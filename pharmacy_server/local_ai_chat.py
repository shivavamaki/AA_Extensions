"""Forward bounded, stateless chat requests to the loopback model server."""

import json
import threading
from contextlib import closing
from http.client import HTTPConnection, HTTPException


MODEL = 'tensorblock/llama3.2-typhoon2-3b-instruct-GGUF:Q2_K'
MAX_REQUEST_BYTES = 128 * 1024
MAX_MESSAGES = 7
MAX_USER_CHARS = 2000
MAX_REPLY_CHARS = 6000
_model_slot = threading.Lock()


def _chat_messages(body):
    messages = body.get('messages') if isinstance(body, dict) else None
    if not isinstance(messages, list) or not 1 <= len(messages) <= MAX_MESSAGES or len(messages) % 2 == 0:
        raise ValueError

    clean = [{
        'role': 'system',
        'content': (
            'You are a general writing and information assistant for pharmacy staff. '
            'Reply in the language the user uses unless they ask for another language. '
            'Be concise. Refer patient-specific clinical or medication decisions to a qualified clinician.'
        ),
    }]
    for index, message in enumerate(messages):
        role = 'assistant' if index % 2 else 'user'
        limit = MAX_REPLY_CHARS if role == 'assistant' else MAX_USER_CHARS
        if not isinstance(message, dict) or message.get('role') != role:
            raise ValueError
        content = message.get('content')
        if not isinstance(content, str) or not content.strip() or len(content) > limit:
            raise ValueError
        content.encode('utf-8')
        clean.append({'role': role, 'content': content})
    return clean


def complete(body):
    try:
        messages = _chat_messages(body)
    except ValueError:
        return 400, {'error': 'Send alternating chat messages ending with a user message of up to 2,000 characters.'}

    return generate(messages)


def generate(messages, *, response_format=None):
    """Share the same process-wide inference slot across local AI features."""
    if not _model_slot.acquire(blocking=False):
        return 429, {'error': 'Local AI is answering another request. Try again shortly.'}
    try:
        request = {
            'model': MODEL,
            'messages': messages,
            'temperature': 0.3,
            'repeat_penalty': 1.2,
            'max_tokens': 256,
            'stream': False,
        }
        if response_format is not None:
            request['response_format'] = response_format
            request['temperature'] = 0
        payload = json.dumps(request, ensure_ascii=False).encode('utf-8')
        # A direct HTTP connection keeps requests on the host and follows no redirects.
        with closing(HTTPConnection('127.0.0.1', 9931, timeout=120)) as connection:
            connection.request('POST', '/v1/chat/completions', payload, {'Content-Type': 'application/json'})
            response = connection.getresponse()
            if response.status != 200:
                return 502, {'error': 'Local AI could not answer. Check that Typhoon 2 is available in the llama app.'}
            raw = response.read(64 * 1024 + 1)
        if len(raw) > 64 * 1024:
            raise ValueError
        choice = json.loads(raw)['choices'][0]
        content = choice['message']['content']
        if not isinstance(content, str) or not content.strip():
            raise ValueError
        content.encode('utf-8')
    except TimeoutError:
        return 504, {'error': 'Local AI took too long to respond. Try a shorter message.'}
    except (OSError, HTTPException):
        return 503, {'error': 'Local AI is unavailable. Open the llama app on the pharmacy server PC.'}
    except (ValueError, IndexError, KeyError, TypeError, RecursionError):
        return 502, {'error': 'Local AI returned an unreadable reply. Try sending your message again.'}
    finally:
        _model_slot.release()

    content = content.strip()
    return 200, {
        'reply': content[:MAX_REPLY_CHARS],
        'truncated': choice.get('finish_reason') == 'length' or len(content) > MAX_REPLY_CHARS,
    }

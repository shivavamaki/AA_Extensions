"""Bounded, coalesced Home Medication builds; credentials stay in worker memory."""
import copy
import threading
from concurrent.futures import Future, TimeoutError
import hm_report_cache as cache

WAIT_SECONDS = 28
_lock = threading.Lock()
_pending = {}
_slots = threading.BoundedSemaphore(8)


def report(directory, context, builder, force_live=False):
    cached = None if force_live else cache.load(directory, context)
    if cached and cached['cacheStatus'] == 'fresh-cache':
        return cached
    key = cache.identity(context)
    if not key:
        raise ValueError('Patient and visit identity required')
    with _lock:
        future = _pending.get(key)
        if future is None:
            if not _slots.acquire(blocking=False):
                if cached:
                    cached['refreshStatus'] = 'busy'
                    return cached
                raise TimeoutError('Report workers busy; please retry shortly')
            future = Future()
            _pending[key] = future

            def run():
                try:
                    raw, result = builder()
                    if not result.get('ok'):
                        raise ValueError('Invalid report')
                    try:
                        cache.save(directory, context, raw, result)
                    except OSError:
                        pass
                    future.set_result(result)
                except Exception as exc:
                    future.set_exception(exc)
                finally:
                    with _lock:
                        _pending.pop(key, None)
                    _slots.release()

            threading.Thread(target=run, name='hm-report-fetch', daemon=True).start()
    if cached:
        cached['refreshStatus'] = 'refreshing'
        return cached
    try:
        return copy.deepcopy(future.result(timeout=WAIT_SECONDS))
    except TimeoutError:
        raise TimeoutError('ArcusAir did not respond within 28 seconds. Please retry or reopen the patient in ArcusAir.') from None

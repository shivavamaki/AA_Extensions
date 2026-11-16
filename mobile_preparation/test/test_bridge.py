import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('bridge', Path(__file__).parents[1] / 'bridge.py')
bridge = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bridge)


class InboxTests(unittest.TestCase):
    def test_hospital_address_is_explicit_and_restricted(self):
        with patch.dict(bridge.os.environ, {'PHARMACY_SERVER_URL':'http://10.134.110.81:8765/'}):
            self.assertEqual(bridge.hospital_address(), 'http://10.134.110.81:8765')
        with patch.dict(bridge.os.environ, {'PHARMACY_SERVER_URL':'https://untrusted.example'}):
            with self.assertRaises(RuntimeError):
                bridge.hospital_address()

    def test_hospital_request_bypasses_system_proxy(self):
        from unittest.mock import MagicMock
        response = MagicMock()
        response.__enter__.return_value.read.return_value = b'{"ok":true}'
        with patch.object(bridge.urllib.request, 'build_opener') as build:
            build.return_value.open.return_value = response
            bridge.request('http://10.134.110.81:8765', '/api/auth/me')
            sent = build.return_value.open.call_args.args[0]
            self.assertEqual(sent.get_header('User-agent'), 'BKN-Mobile-Bridge/0.2')
            handlers = build.call_args.args
            self.assertTrue(any(isinstance(handler, bridge.urllib.request.ProxyHandler) and handler.proxies == {} for handler in handlers))

    def test_no_arguments_interactively_pairs_without_exporting_password(self):
        secret = 'synthetic-bridge-secret-' + 'a' * 32
        responses = [{'token':'synthetic-session'}, {'username':'alice','role':'viewer'}, {'ok':True}, {'ok':True}]
        with patch.object(bridge.sys, 'argv', ['bridge.py']), patch.dict(bridge.os.environ, {}, clear=True), \
             patch('builtins.input', side_effect=['abcdef123456', 'alice']), \
             patch.object(bridge.getpass, 'getpass', side_effect=[secret, 'synthetic-password']), \
             patch.object(bridge, 'save_device') as save, \
             patch.object(bridge, 'request', side_effect=responses) as calls:
            bridge.main()
        save.assert_called_once_with({'ok':True})
        self.assertEqual(calls.call_args_list[0].args[0], bridge.HOSPITAL)
        approval = calls.call_args_list[2]
        self.assertEqual(approval.args, (bridge.WORKER, '/bridge/pairings/approve',
                                        {'code':'ABCDEF123456', 'staffId':'alice'}, secret))
        self.assertEqual(calls.call_args_list[-1].args[1], '/api/auth/logout')

    def test_invalid_interactive_code_stops_before_network_or_secret_prompt(self):
        with patch.object(bridge.sys, 'argv', ['bridge.py']), \
             patch('builtins.input', return_value='invalid'), \
             patch.object(bridge, 'request') as network, \
             patch.object(bridge.getpass, 'getpass') as password:
            with self.assertRaises(RuntimeError):
                bridge.main()
            network.assert_not_called()
            password.assert_not_called()

    def test_private_fields_rejected_before_network_upload(self):
        with self.assertRaises(RuntimeError):
            bridge.minimal_package({'patientName': 'private'})

    def test_device_registry_excludes_credentials(self):
        with tempfile.TemporaryDirectory() as temporary, patch.object(bridge, 'REGISTRY', Path(temporary)):
            device_id = 'dev_'+'a'*32
            bridge.save_device({'deviceId':device_id, 'staffId':'alice', 'token_hash':'never-save', 'credential':'secret'})
            saved = json.loads((Path(temporary)/(device_id+'.json')).read_text())
            self.assertEqual(saved, {'deviceId':device_id,'staffId':'alice'})

    def test_receipt_failure_preserves_local_copy_and_cursor_for_retry(self):
        row = dict(id='sub_'+'a'*32, seq=1, package_id='pkg_'+'b'*32, revision=1,
                   staff_id='alice', received_at=1234, disposition='pending_internal_review')
        with tempfile.TemporaryDirectory() as temporary:
            inbox = Path(temporary)
            def failed(base, path, *args, **kwargs):
                if path.startswith('/bridge/submissions?'):
                    return {'rows':[row], 'nextCursor':1}
                self.assertEqual(json.loads((inbox / (row['id']+'.json')).read_text()), row)
                raise RuntimeError('network failure')
            with patch.object(bridge, 'request', failed), self.assertRaises(RuntimeError):
                bridge.collect('secret', inbox)
            self.assertFalse((inbox / 'cursor.json').exists())
            responses = [{'rows':[row]}, {'ok':True}, {'rows':[]}]
            with patch.object(bridge, 'request', side_effect=responses):
                bridge.collect('secret', inbox)
            self.assertEqual(json.loads((inbox / 'cursor.json').read_text()),1)

    def test_untrusted_file_identifier_is_rejected(self):
        with tempfile.TemporaryDirectory() as temporary:
            with patch.object(bridge, 'request', return_value={'rows':[{'id':'../outside','seq':1}]}):
                with self.assertRaises(RuntimeError):
                    bridge.collect('secret', Path(temporary))


if __name__ == '__main__':
    unittest.main()

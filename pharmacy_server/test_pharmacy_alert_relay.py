"""Verify the acknowledgement bridge exports no staff or alert content."""
import unittest
from unittest.mock import Mock
from pharmacy_alert_relay import RelayClient, RelaySync


class RelayTests(unittest.TestCase):
    def test_group_ack_sync_uses_only_two_routes(self):
        client, store = Mock(), Mock()
        group = 'C' + 'a'*32
        ack = {'id': 'a'*32, 'acknowledgedAt': 123}
        client.request.side_effect = [{'groupId': group, 'acknowledgements': [ack]}, {'ok': True}]
        RelaySync(client, store).sync_once()
        self.assertEqual([call.args for call in client.request.call_args_list], [('/bridge/line-state',), ('/bridge/heartbeat', {})])
        store.import_line_acks.assert_called_once_with(group, [ack])

    def test_bridge_requires_https_and_secret(self):
        with self.assertRaises(ValueError): RelayClient('http://example.com', 'a'*64)
        with self.assertRaises(ValueError): RelayClient('https://example.com', 'invalid')
        self.assertEqual(RelayClient('https://example.com', 'a'*64).url, 'https://example.com')


if __name__ == '__main__': unittest.main()

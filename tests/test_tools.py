import unittest

from mcp_demo.server import add, echo, get_current_time


class ToolTests(unittest.TestCase):
    def test_echo_returns_input(self):
        self.assertEqual(echo("Hello from MCP"), "Hello from MCP")

    def test_add_returns_structured_sum(self):
        self.assertEqual(add(2, 3), {"sum": 5})

    def test_current_time_is_utc_iso_format(self):
        result = get_current_time()
        self.assertTrue(result.endswith("Z"))
        self.assertIn("T", result)


if __name__ == "__main__":
    unittest.main()

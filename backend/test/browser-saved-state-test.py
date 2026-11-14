import unittest
from unittest.mock import patch
from browser_saved_state import wait_saved_state


class SavedStateWaitTests(unittest.TestCase):
    def page(self, replies, read_time=0):
        clock = [0]
        requests = []

        class Response:
            status = 200

            def __init__(self, value):
                self.value = value

            def json(self):
                return self.value

        class Page:
            def get(self, url, **options):
                requests.append(options)
                clock[0] += read_time
                return Response(replies.pop(0))

            def wait_for_timeout(self, milliseconds):
                clock[0] += milliseconds / 1000

        page = Page()
        page.request = page
        return page, clock, requests

    def test_false_states_are_read_again(self):
        page, clock, requests = self.page([{'ready':False}, {'ready':False}, {'ready':True}])
        with patch('browser_saved_state.time.monotonic', side_effect=lambda:clock[0]):
            result = wait_saved_state(page, 'http://fixture/', lambda value:value['ready'], timeout=1)
        self.assertTrue(result['ready'])
        self.assertEqual(len(requests), 3)
        self.assertLess(requests[2]['timeout'], requests[0]['timeout'])

    def test_late_true_response_cannot_pass_deadline(self):
        page, clock, requests = self.page([{'ready':True}], read_time=.02)
        with patch('browser_saved_state.time.monotonic', side_effect=lambda:clock[0]):
            with self.assertRaisesRegex(AssertionError, 'saved-state deadline'):
                wait_saved_state(page, 'http://fixture/', lambda value:value['ready'], timeout=.01)
        self.assertLessEqual(requests[0]['timeout'], 10)
        self.assertGreaterEqual(requests[0]['timeout'], 1)


if __name__ == '__main__':
    unittest.main()

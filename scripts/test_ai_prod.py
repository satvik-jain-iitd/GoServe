import unittest
import ai_prod


class AiProd(unittest.TestCase):
    def test_the_batches_hold_every_file_of_ai_sql_once(self):
        files = [f for b in ai_prod.BATCHES for f in ai_prod.files(b)]
        self.assertEqual(len(files), len(set(files)))
        self.assertEqual(len(files), 76)
        self.assertFalse([f for f in files if "/F6/" in f or "/A5/003_" in f])

    def test_a_dry_run_sends_nothing_and_prints_each_hash(self):
        sent, out = [], []
        ai_prod.run("B1", apply=False, send=sent.append, say=out.append)
        self.assertEqual(sent, [])
        self.assertEqual(len(out), len(ai_prod.files("B1")))
        self.assertRegex(out[0], r"^[0-9a-f]{64}  docs/ai-plan/sql/F1/")

    def test_apply_sends_one_request_a_file_and_stops_at_the_first_error(self):
        sent = []
        def send(sql):
            sent.append(sql)
            if len(sent) == 2:
                raise RuntimeError("boom")
        with self.assertRaises(RuntimeError):
            ai_prod.run("B1", apply=True, send=send, say=lambda _: None)
        self.assertEqual(len(sent), 2)

    def test_a_batch_can_start_again_at_the_file_that_failed(self):
        sent, fs = [], ai_prod.files("B1")
        ai_prod.run("B1", apply=True, send=sent.append, say=lambda _: None, start=fs[3])
        self.assertEqual(len(sent), len(fs) - 3)

    def test_a_start_that_is_not_in_the_batch_is_refused(self):
        with self.assertRaises(ValueError):
            ai_prod.run("B1", apply=True, send=self.fail, say=lambda _: None, start="docs/x.sql")

    def test_an_unknown_batch_is_refused(self):
        with self.assertRaises(KeyError):
            ai_prod.run("docs/x.sql", apply=True, send=self.fail, say=lambda _: None)


if __name__ == "__main__":
    unittest.main()

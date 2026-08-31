import unittest

from build_demo_video import sentence_chunks, two_lines


class SubtitleWrappingTest(unittest.TestCase):
    def test_short_tail_is_merged_without_crashing(self) -> None:
        text = "あ" * 45 + "。"

        chunks = sentence_chunks(text)

        self.assertEqual(text, "".join(chunks))
        self.assertGreaterEqual(len(chunks[-1]), 8)

    def test_sentence_chunks_keep_ascii_terms_whole(self) -> None:
        chunks = sentence_chunks(
            "忘れる前に個人用のObsidian Vaultへ残すAndroidアプリです。",
        )

        for term in ("Obsidian", "Vault", "Android"):
            self.assertTrue(any(term in chunk for chunk in chunks), chunks)

        bridge_chunks = sentence_chunks(
            "AndroidとWebページの間は送信元を制限したメッセージだけでつなぎ、"
            "Access Cookieと一度だけ使うroute nonceはWeb側に閉じています。",
        )
        self.assertTrue(any("route nonce" in chunk for chunk in bridge_chunks), bridge_chunks)

    def test_two_lines_keep_ascii_terms_whole(self) -> None:
        cases = (
            (
                "利用価値の中心であるCapture画面をJetpack Composeで作り、",
                ("Capture", "Jetpack", "Compose"),
            ),
            (
                "保存処理とCloudflare Access認証はWorkerに残しています。",
                ("Cloudflare Access", "Worker"),
            ),
            (
                "すでにcapture.sota411.meという、",
                ("capture.sota411.me",),
            ),
            (
                "Android側の操作と重複しないようにしました。",
                ("Android", "重複"),
            ),
            (
                "エミュレーター上の計装テスト5件が成功しています。",
                ("計装テスト",),
            ),
        )

        for text, terms in cases:
            with self.subTest(text=text):
                lines = two_lines(text).splitlines()
                self.assertLessEqual(len(lines), 2)
                self.assertFalse(any(line.startswith("、") for line in lines), lines)
                for term in terms:
                    self.assertTrue(any(term in line for line in lines), lines)

        punctuation_lines = two_lines("Capture Mobileは、思いつきとURLを、").splitlines()
        self.assertFalse(any(line.startswith("、") for line in punctuation_lines), punctuation_lines)


if __name__ == "__main__":
    unittest.main()

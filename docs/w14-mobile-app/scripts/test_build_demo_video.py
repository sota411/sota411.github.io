import unittest
import tempfile
import subprocess
import wave
from pathlib import Path

from build_demo_video import build_segment, final_duration, sentence_chunks, two_lines, validate_playback_rate
from generate_voiceover import load_sections


class NarrationSectionsTest(unittest.TestCase):
    def test_w15_seven_scene_script_loads_without_padding(self) -> None:
        source = Path(__file__).resolve().parents[1] / "demo-script-w15.md"
        sections = load_sections(source)
        self.assertEqual(7, len(sections))
        self.assertIn("スマホ", sections[0]["text"])

    def test_empty_script_fails(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "empty.md"
            source.write_text("# 空の台本\n", encoding="utf-8")
            with self.assertRaises(ValueError):
                load_sections(source)


class FootagePlaybackTest(unittest.TestCase):
    def test_short_footage_holds_the_result_instead_of_replaying_actions(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            clip = root / "actions.mkv"
            subprocess.run([
                "ffmpeg", "-v", "error", "-y",
                "-f", "lavfi", "-i", "color=red:s=160x90:r=30:d=0.2",
                "-f", "lavfi", "-i", "color=blue:s=160x90:r=30:d=0.2",
                "-filter_complex", "[0:v][1:v]concat=n=2:v=1:a=0[v]",
                "-map", "[v]", "-c:v", "ffv1", str(clip),
            ], check=True)
            voice = root / "voice.wav"
            with wave.open(str(voice), "wb") as stream:
                stream.setparams((1, 2, 24000, 0, "NONE", "not compressed"))
                stream.writeframes(b"\x00\x00" * 24000)
            output = root / "result.mp4"
            build_segment(1, 1.0, voice, root / "unused.png", clip, output)
            pixel = subprocess.run([
                "ffmpeg", "-v", "error", "-ss", "0.85", "-i", str(output),
                "-frames:v", "1", "-vf", "crop=2:2:960:540,scale=1:1",
                "-f", "rawvideo", "-pix_fmt", "rgb24", "-",
            ], check=True, capture_output=True).stdout
            self.assertEqual(3, len(pixel))
            self.assertGreater(pixel[2], pixel[0] + 100, "終了後は青い結果画面を保持する")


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


class PlaybackRateTest(unittest.TestCase):
    def test_final_duration_accounts_for_playback_rate(self) -> None:
        self.assertAlmostEqual(200.0, final_duration(300.0, 1.5))

    def test_playback_rate_must_be_positive(self) -> None:
        for value in (0.0, -1.0):
            with self.subTest(value=value):
                with self.assertRaises(ValueError):
                    validate_playback_rate(value)

    def test_course_duration_gate_is_three_to_five_minutes(self) -> None:
        self.assertEqual(180.0, validate_playback_rate(1.5, source_duration=270.0))
        with self.assertRaises(ValueError):
            validate_playback_rate(1.5, source_duration=269.9)
        with self.assertRaises(ValueError):
            validate_playback_rate(1.5, source_duration=450.1)


if __name__ == "__main__":
    unittest.main()

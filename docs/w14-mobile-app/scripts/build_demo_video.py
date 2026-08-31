#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import re
import subprocess
from pathlib import Path


PAPER = "0xF7F7F5"
VIDEO_NAMES = {
    3: "demo-native-memo.mp4",
    4: "demo-share-url.mp4",
    5: "demo-navigation.mp4",
}


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser()
    parser.add_argument("voice_dir", type=Path)
    parser.add_argument("slides_dir", type=Path)
    parser.add_argument("clips_dir", type=Path)
    parser.add_argument("output", type=Path)
    return parser.parse_args()


def run(command: list[str], cwd: Path | None = None) -> None:
    subprocess.run(command, cwd=cwd, check=True)


def format_srt_time(seconds: float) -> str:
    milliseconds = round(seconds * 1000)
    hours, milliseconds = divmod(milliseconds, 3_600_000)
    minutes, milliseconds = divmod(milliseconds, 60_000)
    secs, milliseconds = divmod(milliseconds, 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{milliseconds:03d}"


ASCII_WORD_CHARS = frozenset("._/-")
LINE_START_FORBIDDEN = frozenset("、。，．！？）)]】」』")


def is_ascii_word_char(char: str) -> bool:
    return char.isascii() and (char.isalnum() or char in ASCII_WORD_CHARS)


def is_safe_break(text: str, boundary: int) -> bool:
    if boundary <= 0 or boundary >= len(text):
        return False
    if text[boundary] in LINE_START_FORBIDDEN:
        return False
    if (
        text[boundary - 1] == " "
        and boundary >= 2
        and is_ascii_word_char(text[boundary - 2])
        and is_ascii_word_char(text[boundary])
    ):
        return False
    return True


def keep_punctuation_on_previous_line(text: str, cut: int) -> int:
    while cut < len(text) and text[cut] in LINE_START_FORBIDDEN:
        cut += 1
    return cut


def keep_ascii_word_whole(text: str, cut: int, minimum: int, maximum: int) -> int:
    if cut <= 0 or cut >= len(text):
        return cut
    if not (is_ascii_word_char(text[cut - 1]) and is_ascii_word_char(text[cut])):
        return cut

    left = cut
    while left > 0 and is_ascii_word_char(text[left - 1]):
        left -= 1
    right = cut
    while right < len(text) and is_ascii_word_char(text[right]):
        right += 1

    candidates = [candidate for candidate in (left, right) if minimum <= candidate <= maximum]
    if not candidates:
        candidates = [candidate for candidate in (left, right) if 0 < candidate < len(text)]
    return min(candidates, key=lambda candidate: abs(candidate - cut)) if candidates else cut


def sentence_chunks(text: str, max_chars: int = 42) -> list[str]:
    sentences = [part for part in re.split(r"(?<=[。！？])", text) if part]
    chunks: list[str] = []
    for sentence in sentences:
        remaining = sentence
        sentence_parts: list[str] = []
        while remaining:
            if len(remaining) <= max_chars:
                sentence_parts.append(remaining)
                break

            cut = min(max_chars, len(remaining))
            minimum = max(8, max_chars // 2)
            boundaries = [
                index + 1
                for index, char in enumerate(remaining[:cut])
                if char in "、，,；;：: "
                and index + 1 >= minimum
                and is_safe_break(remaining, index + 1)
            ]
            if boundaries:
                cut = boundaries[-1]
            cut = keep_ascii_word_whole(
                remaining,
                cut,
                minimum=minimum,
                maximum=min(len(remaining) - 1, max_chars + 8),
            )
            cut = keep_punctuation_on_previous_line(remaining, cut)
            sentence_parts.append(remaining[:cut].rstrip())
            remaining = remaining[cut:].lstrip()

        if len(sentence_parts) >= 2 and len(sentence_parts[-1]) < 8:
            tail = sentence_parts.pop()
            sentence_parts[-1] += tail
        chunks.extend(sentence_parts)
    return chunks


def two_lines(text: str, width: int = 22) -> str:
    if len(text) <= width:
        return text

    preferred = (len(text) + 1) // 2
    minimum = max(6, preferred - 8)
    maximum = min(len(text) - 6, preferred + 8)
    boundaries = [
        index + 1
        for index, char in enumerate(text)
        if char in "、，,；;：: はがをにへとでやのも"
        and minimum <= index + 1 <= maximum
        and is_safe_break(text, index + 1)
    ]
    cut = min(boundaries, key=lambda candidate: abs(candidate - preferred)) if boundaries else preferred
    cut = keep_ascii_word_whole(text, cut, minimum=minimum, maximum=maximum)
    cut = keep_punctuation_on_previous_line(text, cut)
    return text[:cut].rstrip() + "\n" + text[cut:].lstrip()


def make_subtitles(segments: list[dict[str, object]], target: Path) -> float:
    lines: list[str] = []
    cue_index = 1
    cursor = 0.0
    for segment in segments:
        duration = float(segment["durationSeconds"]) + 0.4
        chunks = sentence_chunks(str(segment["text"]))
        weights = [max(1, len(chunk)) for chunk in chunks]
        available = max(0.5, duration - 0.4)
        subtotal = sum(weights)
        chunk_cursor = cursor + 0.1
        for chunk, weight in zip(chunks, weights, strict=True):
            chunk_duration = available * weight / subtotal
            chunk_end = min(cursor + duration - 0.1, chunk_cursor + chunk_duration)
            lines.extend([
                str(cue_index),
                f"{format_srt_time(chunk_cursor)} --> {format_srt_time(chunk_end)}",
                two_lines(chunk),
                "",
            ])
            cue_index += 1
            chunk_cursor = chunk_end
        cursor += duration
    target.write_text("\n".join(lines), encoding="utf-8")
    return cursor


def build_segment(
    index: int,
    duration: float,
    voice: Path,
    slide: Path,
    clip: Path | None,
    target: Path,
) -> None:
    common = [
        "-t", f"{duration:.3f}",
        "-r", "30",
        "-c:v", "libx264",
        "-preset", "medium",
        "-crf", "18",
        "-pix_fmt", "yuv420p",
        "-c:a", "aac",
        "-b:a", "192k",
        "-ar", "48000",
        "-movflags", "+faststart",
        str(target),
    ]
    if clip is None:
        run([
            "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
            "-loop", "1", "-i", str(slide),
            "-i", str(voice),
            "-filter_complex",
            "[0:v]scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=0xF7F7F5[v];[1:a]apad=pad_dur=0.4[a]",
            "-map", "[v]", "-map", "[a]",
            *common,
        ])
        return

    if not clip.is_file():
        raise FileNotFoundError(f"デモクリップがありません: {clip}")
    run([
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
        "-stream_loop", "-1", "-i", str(clip),
        "-f", "lavfi", "-i", f"color=c={PAPER}:s=1920x1080:r=30",
        "-i", str(voice),
        "-filter_complex",
        "[0:v]scale=-2:980[phone];[1:v][phone]overlay=(W-w)/2:(H-h)/2:shortest=1[v];[2:a]apad=pad_dur=0.4[a]",
        "-map", "[v]", "-map", "[a]",
        *common,
    ])


def main() -> None:
    args = parse_args()
    manifest_path = args.voice_dir / "manifest.json"
    if not manifest_path.is_file():
        raise FileNotFoundError(manifest_path)
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    segments = manifest.get("segments", [])
    if len(segments) != 7:
        raise ValueError(f"音声セグメントは7件必要ですが、{len(segments)}件でした")

    build_dir = args.output.parent / "video-build"
    build_dir.mkdir(parents=True, exist_ok=True)
    subtitles = build_dir / "captions.srt"
    total_duration = make_subtitles(segments, subtitles)

    segment_files: list[Path] = []
    for index, segment in enumerate(segments, start=1):
        voice = args.voice_dir / str(segment["file"])
        slide = args.slides_dir / f"slide-{index:02d}.png"
        clip_name = VIDEO_NAMES.get(index)
        clip = args.clips_dir / clip_name if clip_name else None
        if not voice.is_file():
            raise FileNotFoundError(voice)
        if not slide.is_file():
            raise FileNotFoundError(slide)
        target = build_dir / f"segment-{index:02d}.mp4"
        build_segment(
            index=index,
            duration=float(segment["durationSeconds"]) + 0.4,
            voice=voice,
            slide=slide,
            clip=clip,
            target=target,
        )
        segment_files.append(target)

    concat_file = build_dir / "segments.txt"
    concat_file.write_text(
        "".join(f"file '{target.resolve()}'\n" for target in segment_files),
        encoding="utf-8",
    )
    joined = build_dir / "joined.mp4"
    run([
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
        "-f", "concat", "-safe", "0", "-i", str(concat_file),
        "-c", "copy", str(joined),
    ])

    args.output.parent.mkdir(parents=True, exist_ok=True)
    subtitle_filter = (
        "subtitles=captions.srt:force_style='"
        "FontName=Noto Sans CJK JP,FontSize=17,PrimaryColour=&H00FFFFFF,"
        "BackColour=&H70000000,OutlineColour=&H70000000,"
        "BorderStyle=3,Outline=1,Shadow=0,MarginL=40,MarginR=40,"
        "MarginV=28,Alignment=2'"
    )
    run([
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
        "-i", str(joined.resolve()),
        "-vf", subtitle_filter,
        "-c:v", "libx264", "-preset", "medium", "-crf", "18",
        "-pix_fmt", "yuv420p",
        "-c:a", "copy",
        "-movflags", "+faststart",
        str(args.output.resolve()),
    ], cwd=build_dir)

    probe = subprocess.run([
        "ffprobe", "-v", "error", "-show_entries",
        "format=duration:stream=index,codec_name,codec_type,width,height,sample_rate",
        "-of", "json", str(args.output.resolve()),
    ], check=True, capture_output=True, text=True)
    result = json.loads(probe.stdout)
    result["expectedDurationSeconds"] = round(total_duration, 3)
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()

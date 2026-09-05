#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import re
import subprocess
from pathlib import Path


PAPER = "0xF7F7F5"
VIDEO_NAMES = {
    4: "demo-native-memo.mp4",
    5: "demo-share-url.mp4",
    6: "demo-navigation.mp4",
}
MIN_COURSE_DURATION_SECONDS = 180.0
MAX_COURSE_DURATION_SECONDS = 300.0


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser()
    parser.add_argument("voice_dir", type=Path)
    parser.add_argument("slides_dir", type=Path)
    parser.add_argument("clips_dir", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--playback-rate", type=float, default=1.5)
    parser.add_argument("--clip", action="append", metavar="SCENE=FILENAME",
                        help="実演映像を使う場面。指定時は既定の映像対応を置き換える")
    return parser.parse_args()


def run(command: list[str], cwd: Path | None = None) -> None:
    subprocess.run(command, cwd=cwd, check=True)


def normalization_filter(source: Path, rate: str) -> str:
    target = "loudnorm=I=-16:TP=-1.5:LRA=11"
    analysis = subprocess.run([
        "ffmpeg", "-hide_banner", "-nostats", "-i", str(source), "-vn",
        "-af", f"atempo={rate},{target}:print_format=json", "-f", "null", "-",
    ], check=True, capture_output=True, text=True)
    match = re.search(r'\{\s*"input_i".*?\}', analysis.stderr, re.S)
    if match is None:
        raise RuntimeError("音量の測定結果がありません")
    levels = json.loads(match.group())
    if not -70 < float(levels["input_i"]) < 0:
        raise ValueError(f"ナレーション音量が不正です: {levels['input_i']}")
    return (
        f"{target}:measured_I={levels['input_i']}:measured_TP={levels['input_tp']}:"
        f"measured_LRA={levels['input_lra']}:measured_thresh={levels['input_thresh']}:"
        f"offset={levels['target_offset']}:linear=true"
    )


def final_duration(source_duration: float, playback_rate: float) -> float:
    if playback_rate <= 0:
        raise ValueError("再生速度は0より大きい値が必要です")
    return source_duration / playback_rate


def validate_playback_rate(
    playback_rate: float,
    source_duration: float | None = None,
) -> float:
    duration = final_duration(source_duration or 0.0, playback_rate)
    if source_duration is None:
        return playback_rate
    if not MIN_COURSE_DURATION_SECONDS <= duration <= MAX_COURSE_DURATION_SECONDS:
        raise ValueError(
            "最終動画は3〜5分必要です。"
            f"現在は{duration:.1f}秒です（素材{source_duration:.1f}秒、{playback_rate:.2f}倍速）",
        )
    return duration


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
        "-i", str(clip),
        "-i", str(voice),
        "-filter_complex",
        "[0:v]scale=1920:1080:force_original_aspect_ratio=decrease,"
        f"pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color={PAPER},"
        f"tpad=stop_mode=clone:stop_duration={duration:.3f}[v];[1:a]apad=pad_dur=0.4[a]",
        "-map", "[v]", "-map", "[a]",
        *common,
    ])


def main() -> None:
    args = parse_args()
    validate_playback_rate(args.playback_rate)
    manifest_path = args.voice_dir / "manifest.json"
    if not manifest_path.is_file():
        raise FileNotFoundError(manifest_path)
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    segments = manifest.get("segments", [])
    if not segments:
        raise ValueError("音声セグメントがありません")
    video_names = VIDEO_NAMES
    if args.clip:
        video_names = {}
        for specification in args.clip:
            scene_text, name = specification.split("=", 1)
            scene = int(scene_text)
            if not 1 <= scene <= len(segments) or scene in video_names or not name:
                raise ValueError(f"実演映像の指定が不正です: {specification}")
            video_names[scene] = name

    build_dir = args.output.parent / "video-build"
    build_dir.mkdir(parents=True, exist_ok=True)
    subtitles = build_dir / "captions.srt"
    total_duration = make_subtitles(segments, subtitles)
    expected_duration = validate_playback_rate(args.playback_rate, total_duration)

    segment_files: list[Path] = []
    for index, segment in enumerate(segments, start=1):
        voice = args.voice_dir / str(segment["file"])
        slide = args.slides_dir / f"slide-{index:02d}.png"
        clip_name = video_names.get(index)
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
    captioned = build_dir / "captioned.mp4"
    subtitle_filter = (
        "subtitles=captions.srt:force_style='"
        "FontName=Noto Sans CJK JP,FontSize=14,PrimaryColour=&H00FFFFFF,"
        "BackColour=&H70000000,OutlineColour=&H70000000,"
        "BorderStyle=3,Outline=1,Shadow=0,MarginL=40,MarginR=40,"
        "MarginV=8,Alignment=2'"
    )
    run([
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
        "-i", str(joined.resolve()),
        "-vf", subtitle_filter,
        "-c:v", "libx264", "-preset", "medium", "-crf", "18",
        "-pix_fmt", "yuv420p",
        "-c:a", "copy",
        "-movflags", "+faststart",
        str(captioned.resolve()),
    ], cwd=build_dir)

    rate = f"{args.playback_rate:.6f}".rstrip("0").rstrip(".")
    normalized_audio = normalization_filter(captioned.resolve(), rate)
    run([
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
        "-i", str(captioned.resolve()),
        "-filter_complex", f"[0:v]setpts=PTS/{rate}[v];[0:a]atempo={rate},{normalized_audio}[a]",
        "-map", "[v]", "-map", "[a]",
        "-c:v", "libx264", "-preset", "medium", "-crf", "18",
        "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
        "-movflags", "+faststart",
        str(args.output.resolve()),
    ])

    probe = subprocess.run([
        "ffprobe", "-v", "error", "-show_entries",
        "format=duration:stream=index,codec_name,codec_type,width,height,sample_rate",
        "-of", "json", str(args.output.resolve()),
    ], check=True, capture_output=True, text=True)
    result = json.loads(probe.stdout)
    result["sourceDurationSeconds"] = round(total_duration, 3)
    result["playbackRate"] = args.playback_rate
    result["expectedDurationSeconds"] = round(expected_duration, 3)
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()

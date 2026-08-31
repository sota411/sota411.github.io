#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import re
import urllib.parse
import urllib.request
import wave
from pathlib import Path


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("output_dir", type=Path)
    parser.add_argument("--engine", default="http://127.0.0.1:50021")
    parser.add_argument("--speaker", default="ずんだもん")
    parser.add_argument("--style", default="ノーマル")
    parser.add_argument("--speed", type=float, default=1.04)
    return parser.parse_args()


def request_json(url: str, data: bytes | None = None) -> object:
    request = urllib.request.Request(url, data=data)
    request.add_header("Content-Type", "application/json")
    with urllib.request.urlopen(request, timeout=120) as response:
        return json.loads(response.read())


def request_bytes(url: str, data: bytes) -> bytes:
    request = urllib.request.Request(url, data=data)
    request.add_header("Content-Type", "application/json")
    with urllib.request.urlopen(request, timeout=180) as response:
        content_type = response.headers.get_content_type()
        if content_type not in {"audio/wav", "audio/x-wav"}:
            raise RuntimeError(f"VOICEVOXから音声以外が返りました: {content_type}")
        return response.read()


def load_sections(source: Path) -> list[dict[str, str]]:
    sections: list[dict[str, str]] = []
    current_title: str | None = None
    current_lines: list[str] = []
    for raw in source.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        heading = re.match(r"^##\s+\d+\.\s+(.+)$", line)
        if heading:
            if current_title and current_lines:
                sections.append({"title": current_title, "text": "".join(current_lines)})
            current_title = heading.group(1)
            current_lines = []
        elif current_title and line and not line.startswith("#"):
            current_lines.append(line)
    if current_title and current_lines:
        sections.append({"title": current_title, "text": "".join(current_lines)})
    if len(sections) != 7:
        raise ValueError(f"7セクション必要ですが、{len(sections)}件でした")
    return sections


def resolve_style_id(engine: str, speaker_name: str, style_name: str) -> int:
    speakers = request_json(f"{engine.rstrip('/')}/speakers")
    if not isinstance(speakers, list):
        raise RuntimeError("VOICEVOXの話者一覧が配列ではありません")
    for speaker in speakers:
        if speaker.get("name") != speaker_name:
            continue
        for style in speaker.get("styles", []):
            if style.get("name") == style_name:
                return int(style["id"])
        available = ", ".join(style.get("name", "") for style in speaker.get("styles", []))
        raise RuntimeError(f"{speaker_name}に{style_name}がありません。利用可能: {available}")
    raise RuntimeError(f"話者{speaker_name}が見つかりません")


def wav_duration(target: Path) -> float:
    with wave.open(str(target), "rb") as wav_file:
        return wav_file.getnframes() / wav_file.getframerate()


def main() -> None:
    args = parse_args()
    if not args.source.is_file():
        raise FileNotFoundError(args.source)
    args.output_dir.mkdir(parents=True, exist_ok=True)
    engine = args.engine.rstrip("/")
    style_id = resolve_style_id(engine, args.speaker, args.style)
    sections = load_sections(args.source)
    manifest = {
        "engine": engine,
        "speaker": args.speaker,
        "style": args.style,
        "styleId": style_id,
        "credit": f"VOICEVOX:{args.speaker}",
        "segments": [],
    }

    for index, section in enumerate(sections, start=1):
        query_url = f"{engine}/audio_query?{urllib.parse.urlencode({'text': section['text'], 'speaker': style_id})}"
        query = request_json(query_url, data=b"")
        if not isinstance(query, dict):
            raise RuntimeError("audio_queryの応答がオブジェクトではありません")
        query["speedScale"] = args.speed
        query["intonationScale"] = 1.0
        query["volumeScale"] = 1.0
        query["prePhonemeLength"] = 0.18
        query["postPhonemeLength"] = 0.30
        synthesis_url = f"{engine}/synthesis?{urllib.parse.urlencode({'speaker': style_id})}"
        wav_bytes = request_bytes(
            synthesis_url,
            json.dumps(query, ensure_ascii=False).encode("utf-8"),
        )
        target = args.output_dir / f"segment-{index:02d}.wav"
        target.write_bytes(wav_bytes)
        manifest["segments"].append({
            "index": index,
            "title": section["title"],
            "text": section["text"],
            "file": target.name,
            "durationSeconds": round(wav_duration(target), 3),
        })

    (args.output_dir / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(json.dumps(manifest, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()


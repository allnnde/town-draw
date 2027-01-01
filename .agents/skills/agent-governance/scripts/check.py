#!/usr/bin/env python3
"""Read-only checks for local governance files and shared-core drift.

Python 3.11+ standard library only. Custom frontmatter supports the repository's
name/description scalar subset, not general YAML. OpenSpec YAML bodies are not
parsed; generated headers are checked for name and metadata.generatedBy only.
Markdown checks cover inline links/images and reference-style links outside code.
They validate local paths, not remote URLs, anchors, or instruction semantics.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import stat
import sys
import tomllib
from pathlib import Path, PurePosixPath, PureWindowsPath
from urllib.parse import unquote, urlsplit


SKILL_ROOT = ".agents/skills"
CORE_SKILLS = (
    "task-delivery", "change-impact-map", "architecture-guard",
    "validation-runbook", "agent-governance",
)
ROLES = ("architect", "dev", "qa")
GENERATED_SKILLS = (
    "openspec-apply-change", "openspec-archive-change", "openspec-explore",
    "openspec-propose", "openspec-sync-specs", "openspec-update-change",
)
SHARED_FILES = (
    *(f"{SKILL_ROOT}/{name}/SKILL.md" for name in CORE_SKILLS),
    f"{SKILL_ROOT}/task-delivery/references/bootstrap.md",
    f"{SKILL_ROOT}/task-delivery/references/publish.md",
    *(f".codex/agents/{role}.toml" for role in ROLES),
    f"{SKILL_ROOT}/agent-governance/scripts/check.py",
)
LOCAL_FILES = (
    "AGENTS.md", ".codex/config.toml", "openspec/config.yaml",
    f"{SKILL_ROOT}/change-impact-map/references/risk.md",
    f"{SKILL_ROOT}/architecture-guard/references/stack.md",
    f"{SKILL_ROOT}/validation-runbook/references/stack.md",
)
SEMVER = re.compile(r"[0-9]+\.[0-9]+\.[0-9]+(?:[-+][A-Za-z0-9.-]+)?\Z")


def scalar(value: str) -> str:
    """Parse a deliberately limited YAML string scalar without dependencies."""
    value = value.strip()
    if not value:
        raise ValueError("empty scalar")
    if value.startswith('"'):
        result = json.loads(value)
        if not isinstance(result, str):
            raise ValueError("string required")
        return result
    if value.startswith("'"):
        if not re.fullmatch(r"'(?:[^']|'')*'", value):
            raise ValueError("unsupported quoted scalar")
        return value[1:-1].replace("''", "'")
    value = re.split(r"\s+#", value, maxsplit=1)[0].rstrip()
    if value[0] in "|>{[&*!" or re.search(r":\s", value):
        raise ValueError("unsupported scalar syntax")
    return value


def header(text: str) -> list[str]:
    lines = text.splitlines()
    if not lines or lines[0] != "---":
        raise ValueError("missing opening frontmatter marker")
    try:
        return lines[1:lines.index("---", 1)]
    except ValueError:
        raise ValueError("missing closing frontmatter marker") from None


def custom_header(text: str) -> dict[str, str]:
    fields: dict[str, str] = {}
    for line in header(text):
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        match = re.fullmatch(r"(name|description):\s*(.*)", line)
        if not match or match[1] in fields:
            raise ValueError("only unique name/description scalar fields supported")
        fields[match[1]] = scalar(match[2])
    if set(fields) != {"name", "description"} or not all(fields.values()):
        raise ValueError("name and description must be nonempty strings")
    return fields


def generated_header(text: str) -> tuple[str, str]:
    name = version = None
    metadata = False
    metadata_seen = False
    for line in header(text):
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        if not line[0].isspace():
            metadata = False
            if line.startswith("name:"):
                if name is not None:
                    raise ValueError("duplicate name")
                name = scalar(line.partition(":")[2])
            if line.rstrip() == "metadata:":
                if metadata_seen:
                    raise ValueError("duplicate metadata")
                metadata = metadata_seen = True
        elif metadata and line.startswith("  generatedBy:"):
            if version is not None:
                raise ValueError("duplicate metadata.generatedBy")
            version = scalar(line.partition(":")[2])
    if name is None or version is None or not SEMVER.fullmatch(version):
        raise ValueError("name and semver metadata.generatedBy required")
    return name, version


def without_code(text: str) -> str:
    lines = text.splitlines()
    if lines and lines[0] == "---":
        try:
            lines = lines[lines.index("---", 1) + 1:]
        except ValueError:
            pass
    kept = []
    fence = None
    for line in lines:
        match = re.match(r"^ {0,3}(`{3,}|~{3,})", line)
        if match:
            marker = match[1]
            if fence is None:
                fence = marker
            elif marker[0] == fence[0] and len(marker) >= len(fence):
                fence = None
            continue
        if fence is None and not line.startswith(("    ", "\t")):
            kept.append(line)
    return re.sub(r"(`+)(.*?)\1", "", "\n".join(kept), flags=re.DOTALL)


def link_destination(text: str, start: int) -> tuple[str | None, int]:
    """Read an inline destination, including escaped/balanced parentheses."""
    i = start
    while i < len(text) and text[i].isspace():
        i += 1
    if i < len(text) and text[i] == "<":
        end = text.find(">", i + 1)
        if end < 0:
            return None, i
        return text[i + 1:end], end + 1
    result = []
    depth = 0
    while i < len(text):
        char = text[i]
        if char == "\\" and i + 1 < len(text) and text[i + 1] in "() ":
            result.append(text[i + 1])
            i += 2
            continue
        if char == "(" :
            depth += 1
        elif char == ")":
            if depth == 0:
                return "".join(result), i + 1
            depth -= 1
        elif char.isspace() and depth == 0:
            return "".join(result), i
        result.append(char)
        i += 1
    return None, i


def markdown_targets(text: str) -> tuple[list[str], list[str]]:
    text = without_code(text)
    targets: list[str] = []
    missing: list[str] = []
    definitions = {}
    for match in re.finditer(r"(?m)^ {0,3}\[([^]\n]+)\]:\s*(.*)$", text):
        value = match[2].strip()
        target = value[1:value.find(">", 1)] if value.startswith("<") else value.split()[0] if value else ""
        definitions[" ".join(match[1].split()).casefold()] = target
        if target:
            targets.append(target)
    text = re.sub(r"(?m)^ {0,3}\[[^]\n]+\]:.*$", "", text)
    for match in re.finditer(r"\[[^]\n]*\]\(", text):
        target, _ = link_destination(text, match.end())
        if target is None:
            missing.append("unsupported or unclosed inline link")
        elif target:
            targets.append(target)
    for match in re.finditer(r"\[([^]\n]+)\]\[([^]\n]*)\]", text):
        label = " ".join((match[2] or match[1]).split()).casefold()
        if label not in definitions:
            missing.append("undefined reference-style link")
    return targets, missing


def is_reparse(path: Path) -> bool:
    info = path.lstat()
    return path.is_symlink() or bool(
        getattr(info, "st_file_attributes", 0)
        & getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0x400)
    )


class RepoAudit:
    def __init__(self, root: Path):
        self.root = root
        self.errors: list[str] = []
        self.texts: dict[str, str] = {}
        self.versions: set[str] = set()

    def error(self, relative: str, message: str) -> None:
        self.errors.append(f"{relative}: {message}")

    def safe_path(self, relative: str, source: str) -> Path | None:
        candidate = self.root / relative
        try:
            lexical = Path(candidate.absolute())
            # resolve() verifies containment, while lstat() catches in-repo links.
            resolved = candidate.resolve()
            if not resolved.is_relative_to(self.root):
                self.error(source, "local path escapes repository")
                return None
            current = self.root
            for part in lexical.relative_to(self.root).parts:
                if part == "..":
                    current = current.parent
                    if not current.is_relative_to(self.root):
                        self.error(source, "local path escapes repository")
                        return None
                    continue
                current /= part
                if is_reparse(current):
                    self.error(source, "local path uses a symlink or reparse point")
                    return None
            if not resolved.exists():
                self.error(source, "local path does not exist")
                return None
            return resolved
        except (OSError, ValueError, RuntimeError):
            self.error(source, "local path is missing, unreadable or invalid")
            return None

    def read(self, relative: str) -> str | None:
        if relative in self.texts:
            return self.texts[relative]
        path = self.safe_path(relative, relative)
        if path is None:
            return None
        try:
            text = path.read_text(encoding="utf-8-sig").replace("\r\n", "\n").replace("\r", "\n")
        except (OSError, UnicodeError):
            self.error(relative, "cannot read as UTF-8 text")
            return None
        self.texts[relative] = text
        return text

    def check_links(self, relative: str, text: str) -> None:
        targets, problems = markdown_targets(text)
        for problem in problems:
            self.error(relative, problem)
        for target in targets:
            decoded = unquote(target)
            windows = PureWindowsPath(decoded)
            if windows.drive or windows.root or PurePosixPath(decoded).is_absolute():
                self.error(relative, "absolute local link is forbidden")
                continue
            try:
                parsed = urlsplit(decoded)
            except ValueError:
                self.error(relative, "invalid link destination")
                continue
            if parsed.scheme in {"http", "https", "mailto"}:
                continue
            if parsed.scheme:
                self.error(relative, "unsupported nonlocal link scheme")
                continue
            if not parsed.path:
                continue
            target_path = PurePosixPath(relative).parent / parsed.path.replace("\\", "/")
            self.safe_path(str(target_path), relative)

    def run(self) -> None:
        for relative in (*SHARED_FILES, *LOCAL_FILES):
            self.read(relative)
        config = self.texts.get(".codex/config.toml")
        if config is not None:
            try:
                tomllib.loads(config)
            except tomllib.TOMLDecodeError:
                self.error(".codex/config.toml", "invalid TOML")
        for role in ROLES:
            relative = f".codex/agents/{role}.toml"
            text = self.texts.get(relative)
            if text is None:
                continue
            try:
                data = tomllib.loads(text)
            except tomllib.TOMLDecodeError:
                self.error(relative, "invalid TOML")
                continue
            expected = "read-only" if role == "architect" else "workspace-write"
            if data.get("name") != role:
                self.error(relative, "profile identity does not match its filename")
            if data.get("sandbox_mode") != expected:
                self.error(relative, "profile sandbox differs from canonical role permissions")
            if any(key in data for key in ("model", "model_reasoning_effort")):
                self.error(relative, "profile must inherit model and reasoning effort")
            for key in ("description", "developer_instructions"):
                if not isinstance(data.get(key), str) or not data[key].strip():
                    self.error(relative, f"profile requires a nonempty {key}")
        skill_root = self.safe_path(SKILL_ROOT, SKILL_ROOT)
        if skill_root is not None:
            try:
                skill_dirs = sorted(skill_root.iterdir())
            except OSError:
                self.error(SKILL_ROOT, "cannot enumerate skills")
                skill_dirs = []
            for directory in skill_dirs:
                if not directory.is_dir():
                    continue
                relative = f"{SKILL_ROOT}/{directory.name}/SKILL.md"
                if directory.name.startswith("openspec-"):
                    if directory.name not in GENERATED_SKILLS:
                        self.error(relative, "unexpected generated skill name")
                    continue
                text = self.read(relative)
                if text is None:
                    continue
                try:
                    data = custom_header(text)
                    if data["name"] != directory.name:
                        self.error(relative, "skill name does not match its folder")
                except (ValueError, json.JSONDecodeError):
                    self.error(relative, "invalid custom frontmatter; only name/description string scalars supported")
        for name in GENERATED_SKILLS:
            relative = f"{SKILL_ROOT}/{name}/SKILL.md"
            text = self.read(relative)
            if text is None:
                continue
            try:
                actual, version = generated_header(text)
                if actual != name:
                    self.error(relative, "generated skill name does not match its folder")
                self.versions.add(version)
            except (ValueError, json.JSONDecodeError):
                self.error(relative, "invalid generated name/metadata.generatedBy header")
        if len(self.versions) != 1:
            self.error(SKILL_ROOT, "generatedBy versions must be uniform across six skills")
        marker_path = f"{SKILL_ROOT}/.openspec-target"
        marker = self.read(marker_path)
        if marker is not None and marker.strip() != "codex":
            self.error(marker_path, "expected codex target")
        copilot = ".github/copilot-instructions.md"
        if (self.root / copilot).exists():
            self.read(copilot)
        for relative, text in list(self.texts.items()):
            if relative.endswith(".md") and not any(
                relative == f"{SKILL_ROOT}/{name}/SKILL.md" for name in GENERATED_SKILLS
            ):
                self.check_links(relative, text)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", type=Path, action="append", help="Repository root; repeat to compare shared files. Default: current directory.")
    args = parser.parse_args()
    roots = []
    for argument in args.repo or [Path.cwd()]:
        try:
            root = argument.resolve(strict=True)
        except (OSError, RuntimeError):
            parser.error("a --repo directory is missing or cannot be resolved")
        if not root.is_dir():
            parser.error("--repo must identify a directory")
        if root not in roots:
            roots.append(root)
    audits = [RepoAudit(root) for root in roots]
    for audit in audits:
        audit.run()
    errors = sum(len(audit.errors) for audit in audits)
    for audit in audits:
        for message in audit.errors:
            print(f"ERROR [{audit.root.name}] {message}")
    if len(audits) > 1:
        for relative in SHARED_FILES:
            digests = {
                str(audit.root): hashlib.sha256(audit.texts[relative].encode("utf-8")).hexdigest()
                for audit in audits if relative in audit.texts
            }
            if len(set(digests.values())) > 1:
                errors += 1
                print(f"DRIFT {relative}")
                for root, digest in digests.items():
                    print(f"  [{Path(root).name}] sha256={digest}")
        versions = {next(iter(audit.versions)) for audit in audits if len(audit.versions) == 1}
        if len(versions) > 1:
            errors += 1
            print("DRIFT generatedBy versions differ between repositories")
            for audit in audits:
                if len(audit.versions) == 1:
                    print(f"  [{audit.root.name}] generatedBy={next(iter(audit.versions))}")
    if errors:
        print(f"FAIL: {errors} finding(s) in {len(audits)} repository/repositories.")
        return 1
    print(f"OK: {len(audits)} repository/repositories; {len(SHARED_FILES)} shared files checked; local stack files may differ.")
    print("Limits: scalar frontmatter subset; generated header checks only; no full YAML, remote URL/anchor, semantic, runtime or effective-permission validation.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

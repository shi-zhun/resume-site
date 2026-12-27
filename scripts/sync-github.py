#!/usr/bin/env python3
"""简历站 GitHub 代码同步脚本：把 Gitee（origin）的 master 与 tags 单向镜像到 GitHub。

参考 DrWork 的 .github/workflows/sync-from-gitee.yml：Gitee 是唯一源头，GitHub 只读。
只同步指定分支与 tags，绝不推送本地备份分支（backup/pre-phone-scrub-* 含旧手机号历史），
也不要用 git push --mirror。

认证：优先读取环境变量 GITHUB_TOKEN，其次读取仓库根目录 .env（已 gitignore）里的
GITHUB_TOKEN，通过临时的 git http.extraheader 注入，不写入 git 配置、不打印到终端。

用法:
    python scripts/sync-github.py                 # 同步 origin/master 与 tags 到 GitHub
    python scripts/sync-github.py --dry-run       # 只打印将要执行的 git 命令
    python scripts/sync-github.py --branch master --github-url https://github.com/shi-zhun/resume-site.git
    python scripts/sync-github.py --no-tags       # 只同步分支，不同步 tags
"""
from __future__ import annotations

import argparse
import base64
import os
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlsplit

DEFAULT_GITHUB_URL = "https://github.com/shi-zhun/resume-site.git"
DEFAULT_BRANCH = "master"
DEFAULT_SOURCE_REMOTE = "origin"
DEFAULT_GITHUB_REMOTE = "github"
TMP_REF_PREFIX = "refs/sync/gitee"


def run(cmd: list[str], dry_run: bool = False, env: dict[str, str] | None = None) -> int:
    prefix = "[dry-run] $ " if dry_run else "$ "
    print(prefix + " ".join(cmd))
    if dry_run:
        return 0
    return subprocess.call(cmd, env=env)


def load_token(repo_root: str) -> str | None:
    """读取 GitHub token：环境变量 GITHUB_TOKEN / GH_TOKEN 优先，其次仓库根目录 .env。"""
    for key in ("GITHUB_TOKEN", "GH_TOKEN"):
        value = os.environ.get(key, "").strip()
        if value:
            return value
    env_file = Path(repo_root) / ".env"
    try:
        lines = env_file.read_text(encoding="utf-8", errors="ignore").splitlines()
    except OSError:
        return None
    for line in lines:
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or "=" not in stripped:
            continue
        key, value = stripped.split("=", 1)
        if key.strip() in ("GITHUB_TOKEN", "GH_TOKEN"):
            value = value.strip().strip('"').strip("'")
            if value:
                return value
    return None


def github_auth_env(url: str, token: str | None) -> dict[str, str] | None:
    """给 git 子进程注入临时认证头（仅 github.com 的 https 地址），不落盘、不打印。"""
    if not token:
        return None
    parts = urlsplit(url)
    if parts.scheme != "https" or parts.hostname not in ("github.com", "www.github.com"):
        return None
    basic = base64.b64encode(f"x-access-token:{token}".encode("utf-8")).decode("ascii")
    env = os.environ.copy()
    count = int(env.get("GIT_CONFIG_COUNT", "0") or "0")
    env[f"GIT_CONFIG_KEY_{count}"] = f"http.{parts.scheme}://{parts.hostname}/.extraheader"
    env[f"GIT_CONFIG_VALUE_{count}"] = f"AUTHORIZATION: basic {basic}"
    env["GIT_CONFIG_COUNT"] = str(count + 1)
    return env


def ensure_git_repo() -> None:
    try:
        result = subprocess.run(
            ["git", "rev-parse", "--is-inside-work-tree"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
    except OSError:
        print("错误：未找到 git，请先安装 Git 并加入 PATH。", file=sys.stderr)
        raise SystemExit(2)
    if result.returncode != 0:
        print("错误：请在 resume-site 仓库目录内运行本脚本。", file=sys.stderr)
        raise SystemExit(2)


def remote_url(name: str) -> str | None:
    result = subprocess.run(
        ["git", "remote", "get-url", name],
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        return None
    return result.stdout.strip()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="把 Gitee 的代码单向同步到 GitHub（只推指定分支与 tags，不推备份分支）"
    )
    parser.add_argument(
        "--source-remote",
        default=DEFAULT_SOURCE_REMOTE,
        help=f"Gitee 远端名，默认 {DEFAULT_SOURCE_REMOTE}",
    )
    parser.add_argument(
        "--branch",
        default=DEFAULT_BRANCH,
        help=f"要同步的分支，默认 {DEFAULT_BRANCH}",
    )
    parser.add_argument(
        "--github-url",
        default=DEFAULT_GITHUB_URL,
        help=f"GitHub 仓库地址，默认 {DEFAULT_GITHUB_URL}",
    )
    parser.add_argument(
        "--github-remote",
        default=DEFAULT_GITHUB_REMOTE,
        help=f"本地 GitHub 远端名，默认 {DEFAULT_GITHUB_REMOTE}",
    )
    parser.add_argument("--no-tags", action="store_true", help="不同步 tags")
    parser.add_argument(
        "--force",
        action="store_true",
        help="分支推送加 --force（仅首次重写 GitHub 历史时使用，慎用）",
    )
    parser.add_argument("--dry-run", action="store_true", help="只打印命令，不真正执行")
    args = parser.parse_args(argv)

    ensure_git_repo()

    source_url = remote_url(args.source_remote)
    if source_url is None:
        print(f"错误：找不到 Git 远端 {args.source_remote!r}，无法从 Gitee 拉取。", file=sys.stderr)
        return 2
    print(f"源头（Gitee）: {args.source_remote} -> {source_url}")
    print(f"目标（GitHub）: {args.github_remote} -> {args.github_url}")
    print(f"同步内容: 分支 {args.branch}" + ("（不同步 tags）" if args.no_tags else " + tags"))

    repo_root = subprocess.run(
        ["git", "rev-parse", "--show-toplevel"],
        capture_output=True,
        text=True,
    ).stdout.strip() or "."
    token = load_token(repo_root)
    auth_env = github_auth_env(args.github_url, token)
    if auth_env is not None:
        print("认证: 使用 GITHUB_TOKEN（来自环境变量或 .env）")
    elif token:
        print("认证: 目标地址不是 https://github.com/，忽略 GITHUB_TOKEN，走默认 git 凭据")
    else:
        print("认证: 未找到 GITHUB_TOKEN，使用本机 git 凭据（如 Git Credential Manager）")

    temp_ref = f"{TMP_REF_PREFIX}/{args.branch}"

    # 1. 从 Gitee 拉取最新分支到临时 ref（不动本地工作区与本地分支）
    fetch_cmd = [
        "git",
        "fetch",
        args.source_remote,
        f"+refs/heads/{args.branch}:{temp_ref}",
    ]
    if not args.no_tags:
        fetch_cmd.append("--tags")
    if run(fetch_cmd, args.dry_run) != 0:
        print("错误：从 Gitee 拉取失败，已中止。", file=sys.stderr)
        return 1

    # 2. 确保本地 GitHub 远端存在且地址正确
    existing = remote_url(args.github_remote)
    if existing is None:
        if run(["git", "remote", "add", args.github_remote, args.github_url], args.dry_run) != 0:
            return 1
    elif existing != args.github_url:
        print(f"更新远端 {args.github_remote} 地址: {existing} -> {args.github_url}")
        if run(["git", "remote", "set-url", args.github_remote, args.github_url], args.dry_run) != 0:
            return 1

    # 3. 推送分支与 tags（只推这一个分支，绝不推本地备份分支）
    branch_cmd = ["git", "push"]
    if args.force:
        branch_cmd.append("--force")
    branch_cmd += [args.github_remote, f"{temp_ref}:refs/heads/{args.branch}"]
    if run(branch_cmd, args.dry_run, env=auth_env) != 0:
        print("错误：推送到 GitHub 失败。请检查 GitHub 仓库是否已创建、凭据是否有效、是否有 contents/workflows 写权限。", file=sys.stderr)
        return 1

    if not args.no_tags:
        if run(["git", "push", args.github_remote, "--tags"], args.dry_run, env=auth_env) != 0:
            print("错误：推送 tags 失败。", file=sys.stderr)
            return 1

    # 4. 清理临时 ref
    if not args.dry_run:
        subprocess.run(["git", "update-ref", "-d", temp_ref], stdout=subprocess.DEVNULL)

    print(f"同步完成：{args.source_remote}/{args.branch} -> {args.github_remote}/{args.branch}"
          + ("" if args.no_tags else "（含 tags）"))
    return 0


if __name__ == "__main__":
    sys.exit(main())

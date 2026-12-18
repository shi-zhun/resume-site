#!/usr/bin/env python3
"""简历站「访问记录」查看器：只读本机 Caddy 访问日志，不联网、不上传、不改站点。

日志由 Caddy 写入宿主机（默认 D:\\program\\app\\resume-web\\logs\\access.log），
真实访客 IP 由 frp 的 PROXY protocol v2 透传给 Caddy。记录只留在本机，不经过网站，也不对外公开。

用法：
    python scripts/visits.py                 # 最近 7 天的页面访问与关键动作
    python scripts/visits.py --days 1        # 只看今天
    python scripts/visits.py --all --limit 0 # 全部记录
    python scripts/visits.py --all-requests  # 连图片/脚本/404 等请求一起看
    python scripts/visits.py --include-bots  # 把爬虫/脚本请求也算进来
    python scripts/visits.py --json          # 输出 JSON（便于自己再加工）
    python scripts/visits.py --log PATH      # 指定其它日志文件
"""
from __future__ import annotations

import argparse
import ipaddress
import json
import os
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from datetime import datetime, timedelta
from pathlib import Path
from urllib.parse import unquote, urlsplit

DEFAULT_LOG = Path(os.environ.get("RESUME_VISIT_LOG", r"D:\program\app\resume-web\logs\access.log"))

BOT_RE = re.compile(
    r"bot|crawl|spider|slurp|curl|wget|python-requests|python-urllib|httpx|aiohttp|"
    r"go-http-client|java/|okhttp|scrapy|headless|phantomjs|facebookexternalhit|"
    r"bytespider|petalbot|yandex|ahrefs|semrush|mj12|dotbot|bingpreview|applebot|"
    r"gptbot|claudebot|ccbot|meta-external|node-fetch|libwww|winhttp|postman|"
    r"frps-monitor|keyword-daemon",
    re.IGNORECASE,
)


def iter_log_objects(files: list[Path]):
    for f in files:
        try:
            fh = f.open("r", encoding="utf-8", errors="replace")
        except OSError:
            continue
        with fh:
            for line in fh:
                line = line.strip()
                if not line.startswith("{"):
                    continue
                try:
                    yield json.loads(line)
                except json.JSONDecodeError:
                    continue


def resolve_log_files(path: Path) -> list[Path]:
    """当前日志 + 同目录下轮转出来的旧日志（按修改时间从旧到新）。"""
    if not path.parent.is_dir():
        return []
    rotated = sorted(
        (p for p in path.parent.glob(f"{path.stem}-*{path.suffix}") if p.is_file()),
        key=lambda p: p.stat().st_mtime,
    )
    files = [p for p in rotated if p != path]
    if path.is_file():
        files.append(path)
    return files


def normalize_ip(ip: str) -> str:
    ip = (ip or "").strip()
    if ip.startswith("::ffff:"):
        ip = ip[7:]
    return ip


def is_local_ip(ip: str) -> bool:
    try:
        addr = ipaddress.ip_address(ip)
    except ValueError:
        return False
    return addr.is_private or addr.is_loopback or addr.is_link_local or addr.is_reserved or addr.is_multicast


def parse_ua(ua: str) -> tuple[bool, str, str]:
    """返回 (是否机器人, 设备, 环境)。环境形如 Windows · Chrome / Android · 微信。"""
    if not ua:
        return True, "机器人", "未提供 UA"
    bot = bool(BOT_RE.search(ua))
    if bot:
        device = "机器人"
        if re.search(r"headless", ua, re.I):
            browser = "Headless 浏览器"
        elif re.search(r"curl/", ua, re.I):
            browser = "curl"
        elif re.search(r"wget", ua, re.I):
            browser = "wget"
        elif re.search(r"python-requests|python-urllib", ua, re.I):
            browser = "Python 脚本"
        elif re.search(r"go-http-client", ua, re.I):
            browser = "Go 脚本"
        elif re.search(r"bingbot|bingpreview", ua, re.I):
            browser = "BingBot"
        elif re.search(r"googlebot", ua, re.I):
            browser = "GoogleBot"
        elif re.search(r"baiduspider", ua, re.I):
            browser = "BaiduSpider"
        elif re.search(r"frps-monitor", ua, re.I):
            browser = "frps 探活"
        elif re.search(r"keyword-daemon", ua, re.I):
            browser = "服务商检测"
        elif re.search(r"bytespider", ua, re.I):
            browser = "Bytespider"
        elif re.search(r"yandex", ua, re.I):
            browser = "YandexBot"
        else:
            browser = "爬虫 / 脚本"
    else:
        device = "桌面"
        if re.search(r"iPad|Tablet", ua, re.I):
            device = "平板"
        elif re.search(r"Mobi|iPhone|Android", ua, re.I):
            device = "手机"
        if re.search(r"MicroMessenger", ua):
            browser = "微信"
        elif re.search(r"DingTalk", ua):
            browser = "钉钉"
        elif re.search(r"AlipayClient", ua):
            browser = "支付宝"
        elif re.search(r"QQBrowser|MQQBrowser|\bQQ/", ua):
            browser = "QQ 浏览器"
        elif re.search(r"Edg(?:e|A|iOS)?/", ua):
            browser = "Edge"
        elif re.search(r"OPR/|Opera", ua):
            browser = "Opera"
        elif re.search(r"Firefox/|FxiOS/", ua):
            browser = "Firefox"
        elif re.search(r"Chrome/|CriOS/", ua):
            browser = "Chrome"
        elif "Safari/" in ua and "Version/" in ua:
            browser = "Safari"
        else:
            browser = "其他浏览器"
    if re.search(r"Windows", ua):
        os_name = "Windows"
    elif re.search(r"iPhone", ua):
        os_name = "iOS"
    elif re.search(r"iPad", ua):
        os_name = "iPadOS"
    elif re.search(r"HarmonyOS", ua):
        os_name = "HarmonyOS"
    elif re.search(r"Android", ua):
        os_name = "Android"
    elif re.search(r"Mac OS X|Macintosh", ua):
        os_name = "macOS"
    elif re.search(r"Linux", ua):
        os_name = "Linux"
    else:
        os_name = ""
    env = f"{os_name} · {browser}" if os_name else browser
    return bot, device, env


def classify(path: str, status: int) -> str | None:
    if status == 404:
        return None
    if path in ("/", "/index.html"):
        return "打开页面" if status == 200 else None
    if path == "/resume.pdf":
        return "下载简历" if status in (200, 206) else None
    if path == "/wechat-qr.jpg":
        return "查看微信二维码" if status == 200 else None
    if path.startswith("/certificates/"):
        return "查看证书" if status == 200 else None
    return None


def referer_label(ref: str, host: str) -> str:
    if not ref:
        return "直接访问"
    try:
        u = urlsplit(ref)
    except ValueError:
        return ref[:40]
    h = u.netloc
    if not h:
        return ref[:40]
    if host and h == host:
        return "站内跳转"
    return h


def load_records(files: list[Path], *, cutoff: float | None, all_requests: bool, include_bots: bool) -> list[dict]:
    records: list[dict] = []
    for obj in iter_log_objects(files):
        if not str(obj.get("logger", "")).startswith("http.log.access"):
            continue
        ts = obj.get("ts")
        if not isinstance(ts, (int, float)):
            continue
        if cutoff is not None and ts < cutoff:
            continue
        req = obj.get("request") or {}
        method = str(req.get("method", "")).upper()
        if method != "GET":
            continue
        uri = str(req.get("uri") or "/")
        path = unquote(urlsplit(uri).path or "/")
        status = int(obj.get("status") or 0)
        kind = classify(path, status)
        if not all_requests and kind is None:
            continue
        if all_requests and kind is None:
            kind = "404" if status == 404 else "资源"
        headers = req.get("headers") or {}
        ua = (headers.get("User-Agent") or [""])[0]
        ref = (headers.get("Referer") or [""])[0]
        host = str(req.get("host") or "")
        ip = normalize_ip(str(req.get("remote_ip") or req.get("client_ip") or ""))
        bot, device, env = parse_ua(ua)
        if bot and not include_bots:
            continue
        local = is_local_ip(ip)
        note = ""
        if kind == "打开页面":
            note = referer_label(ref, host)
        elif kind == "查看证书":
            note = path.rsplit("/", 1)[-1]
        elif kind in ("资源", "404"):
            note = path
        records.append({
            "ts": float(ts),
            "time": datetime.fromtimestamp(ts).strftime("%Y-%m-%d %H:%M:%S"),
            "ip": ip,
            "kind": kind,
            "method": method,
            "path": path,
            "query": urlsplit(uri).query,
            "status": status,
            "ua": ua,
            "ref": ref,
            "host": host,
            "bot": bot,
            "local": local,
            "device": device,
            "env": env,
            "note": note,
            "duration_ms": round(float(obj.get("duration") or 0) * 1000, 1),
            "size": int(obj.get("size") or 0),
        })
    records.sort(key=lambda r: r["ts"])
    return records


# ---------- 展示 ----------
def disp_width(s: str) -> int:
    return sum(2 if unicodedata.east_asian_width(ch) in "WF" else 1 for ch in s)


def trunc_disp(s: str, width: int) -> str:
    if disp_width(s) <= width:
        return s
    out = ""
    w = 0
    for ch in s:
        cw = 2 if unicodedata.east_asian_width(ch) in "WF" else 1
        if w + cw > width - 1:
            break
        out += ch
        w += cw
    return out + "…"


def pad_disp(s: str, width: int) -> str:
    return s + " " * max(0, width - disp_width(s))


def print_report(records: list[dict], files: list[Path], args, cutoff: float | None, today_start: datetime) -> None:
    scope = "全部" if cutoff is None else f"最近 {args.days} 天（{datetime.fromtimestamp(cutoff):%Y-%m-%d %H:%M} 起）"
    print(f"访问记录 · {args.log}")
    print(f"范围：{scope}    日志文件：{len(files)} 个    模式：{'全部请求' if args.all_requests else '页面访问 + 关键动作'}")
    print("=" * 96)

    human = [r for r in records if not r["bot"]]
    public = [r for r in human if not r["local"]]
    pages = [r for r in public if r["kind"] == "打开页面"]
    pv, uv = len(pages), len({r["ip"] for r in pages})
    today_pages = [r for r in pages if datetime.fromtimestamp(r["ts"]) >= today_start]
    today_pv, today_uv = len(today_pages), len({r["ip"] for r in today_pages})
    print(f"页面访问：累计 {pv} 次 / {uv} 个独立 IP    今日 {today_pv} 次 / {today_uv} 个独立 IP"
          + ("    （已排除内网与本机测试请求）" if any(r["local"] for r in human) else ""))

    actions = Counter(r["kind"] for r in public if r["kind"] in ("下载简历", "查看微信二维码", "查看证书"))
    if actions:
        detail = " · ".join(f"{k} {v}" for k, v in actions.items())
        print(f"关键动作：{detail}")

    by_day: dict[str, list[dict]] = defaultdict(list)
    for r in pages:
        by_day[datetime.fromtimestamp(r["ts"]).strftime("%Y-%m-%d")].append(r)
    if by_day:
        print("按天：  " + "   ".join(
            f"{day} {len(rs)} 次/{len({r['ip'] for r in rs})} IP" for day, rs in sorted(by_day.items())[-10:]
        ))
    print("-" * 96)

    if not records:
        print("该范围内没有匹配的访问记录。" + ("" if args.all_requests else "  可加 --all-requests / --include-bots 看全部请求。"))
        return

    shown = records if args.limit <= 0 else records[-args.limit:]
    if len(shown) < len(records):
        print(f"（共 {len(records)} 条，仅显示最近 {len(shown)} 条；--limit 0 查看全部）")

    rows = []
    for r in shown:
        notes = [r["note"]] if r["note"] else []
        if r["bot"]:
            notes.append("机器人")
        if r["local"]:
            notes.append("内网")
        rows.append((
            r["time"], r["kind"], r["ip"] or "-", r["device"], r["env"], " / ".join(notes),
        ))

    headers = ("时间", "类型", "IP", "设备", "环境", "来源 / 备注")
    widths = [
        19,
        max(disp_width(headers[1]), *(disp_width(x[1]) for x in rows), 8),
        max(8, min(24, max(disp_width(x[2]) for x in rows))),
        max(disp_width(headers[3]), *(disp_width(x[3]) for x in rows)),
        max(14, *(disp_width(x[4]) for x in rows)),
        24,
    ]
    print("  ".join(pad_disp(h, w) for h, w in zip(headers, widths)).rstrip())
    print("  ".join("-" * w for w in widths))
    for row in rows:
        cells = [
            pad_disp(row[0], widths[0]),
            pad_disp(row[1], widths[1]),
            pad_disp(trunc_disp(row[2], widths[2]), widths[2]),
            pad_disp(row[3], widths[3]),
            pad_disp(trunc_disp(row[4], widths[4]), widths[4]),
            trunc_disp(row[5], widths[5]),
        ]
        print("  ".join(cells).rstrip())
    print()
    print("提示：IP 归属地可自行搜索；同一访客多次刷新会记多条。日志只在本机，不要提交进仓库或上传。")


def main() -> int:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8")
        except Exception:
            pass

    ap = argparse.ArgumentParser(description="查看本机 Caddy 记录的简历站访问日志（只读）")
    ap.add_argument("--log", default=str(DEFAULT_LOG), help=f"访问日志路径（默认 {DEFAULT_LOG}）")
    ap.add_argument("--days", type=int, default=7, help="查看最近几天（默认 7；0 等同 --all）")
    ap.add_argument("--all", action="store_true", help="不限时间，查看全部")
    ap.add_argument("--limit", type=int, default=60, help="最多显示多少条（默认 60；0 显示全部）")
    ap.add_argument("--all-requests", action="store_true", help="连图片/脚本/404 等所有 GET 请求一起看")
    ap.add_argument("--include-bots", action="store_true", help="包含爬虫与脚本请求（默认不显示、不计入统计）")
    ap.add_argument("--json", action="store_true", help="以 JSON 输出匹配到的记录")
    args = ap.parse_args()

    log_path = Path(args.log)
    files = resolve_log_files(log_path)
    if not files:
        print(f"找不到访问日志：{log_path}", file=sys.stderr)
        print("请确认 resume-web 容器在运行并已开启访问日志；或用 --log 指定日志路径。", file=sys.stderr)
        return 1

    now = datetime.now()
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    if args.all or args.days <= 0:
        cutoff = None
    else:
        cutoff = (today_start - timedelta(days=args.days - 1)).timestamp()

    records = load_records(files, cutoff=cutoff, all_requests=args.all_requests, include_bots=args.include_bots)

    if args.json:
        print(json.dumps(records, ensure_ascii=False, indent=2))
        return 0

    print_report(records, files, args, cutoff, today_start)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

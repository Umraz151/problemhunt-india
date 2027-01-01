"""Post one ProblemHunt daily card to the second Threads account (@inspirewithumraz).

Uses a dedicated persistent Chrome profile so @mohammedumrazansari (in-app browser)
and @inspirewithumraz (this script) stay logged in simultaneously.

Usage:
    python scripts/threads_iu_post.py [day_number]

With no argument, picks the entry matching today's date in Asia/Kolkata.
Skips if that date is already in THREADS-IU-POST-LOG.md.
"""

import json
import os
import sys
import time
from datetime import datetime
from zoneinfo import ZoneInfo

from playwright.sync_api import sync_playwright

ROOT = r"C:\Users\Umraz_Ansari\problemhunt"
CALENDAR = os.path.join(ROOT, "DAILY-CALENDAR.json")
LOG = os.path.join(ROOT, "THREADS-IU-POST-LOG.md")
PROFILE = r"C:\Users\Umraz_Ansari\AppData\Local\Temp\opencode\ph-browser-profile"
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
HANDLE = "inspirewithumraz"


def pick_entry(day_arg):
    with open(CALENDAR, encoding="utf-8") as f:
        days = json.load(f)["days"]
    if day_arg:
        matches = [d for d in days if str(d["day"]) == str(day_arg)]
    else:
        today = datetime.now(ZoneInfo("Asia/Kolkata")).strftime("%Y-%m-%d")
        matches = [d for d in days if d["date"] == today]
    return matches[0] if matches else None


def already_logged(date):
    if not os.path.exists(LOG):
        return False
    with open(LOG, encoding="utf-8") as f:
        return any(line.strip().startswith(f"- {date} |") for line in f)


def log_post(entry, post_url):
    os.makedirs(ROOT, exist_ok=True)
    with open(LOG, "a", encoding="utf-8") as f:
        if os.path.getsize(LOG) == 0:
            f.write("# Threads @inspirewithumraz post log\n\n")
        f.write(
            f"- {entry['date']} | {entry['day']} | {entry['problemId']} | "
            f"{entry['angle']} | Threads (@{HANDLE}) | "
            f"daily-images/day-{entry['day']:02d}-{entry['problemId']}.png | {post_url}\n"
        )


def main():
    entry = pick_entry(sys.argv[1] if len(sys.argv) > 1 else None)
    if not entry:
        print("No calendar entry for requested day/date; stopping.")
        return 0
    if already_logged(entry["date"]):
        print(f"Already posted to @{HANDLE} on {entry['date']}; stopping (no double-post).")
        return 0

    image = os.path.join(
        ROOT, "daily-images", f"day-{entry['day']:02d}-{entry['problemId']}.png"
    )
    if not os.path.exists(image):
        print(f"Missing image {image}; generating...")
        import subprocess
        subprocess.run(
            [sys.executable, os.path.join(ROOT, "scripts", "daily_card.py"), str(entry["day"])],
            check=True,
        )

    with sync_playwright() as p:
        ctx = p.chromium.launch_persistent_context(
            PROFILE,
            headless=False,
            executable_path=CHROME,
            args=["--start-maximized"],
            no_viewport=True,
        )
        try:
            page = ctx.pages[0] if ctx.pages else ctx.new_page()
            page.goto("https://www.threads.com/", wait_until="domcontentloaded", timeout=45000)
            page.wait_for_timeout(2500)

            # Ensure we're logged in as @inspirewithumraz
            if page.locator(f'a[href="/@{HANDLE}"]').count() == 0:
                print("Not logged in as @inspirewithumraz; attempting Instagram login card...")
                page.goto(
                    "https://www.threads.com/login?show_choice_screen=false",
                    wait_until="domcontentloaded",
                )
                page.wait_for_timeout(1800)
                page.get_by_text(HANDLE).first.click()
                page.wait_for_timeout(3500)
            if page.locator(f'a[href="/@{HANDLE}"]').count() == 0:
                raise RuntimeError(f"Threads session is not @{HANDLE}")

            composer = page.locator('[aria-label="Empty text field. Type to compose a new post."]')
            if composer.count() == 0:
                page.goto("https://www.threads.com/", wait_until="domcontentloaded")
                page.wait_for_timeout(2000)
                composer = page.locator('[aria-label="Empty text field. Type to compose a new post."]')
            composer.first.click()
            page.wait_for_timeout(600)

            # Attach image first (Threads keeps composer open when a link is in the text)
            file_input = page.locator('input[type="file"]')
            if file_input.count() == 0:
                raise RuntimeError("No file input in Threads composer")
            file_input.first.set_input_files(image)
            page.get_by_role("button", name="Remove").first.wait_for(timeout=15000)
            print("Image attached:", image)

            # Fill long copy (includes ProblemHunt link) in the opened contenteditable editor
            editor = page.locator('[contenteditable="true"][role="textbox"]')
            editor.first.wait_for(state="visible", timeout=10000)
            editor.first.fill(entry["long"])
            page.wait_for_timeout(1200)

            post_buttons = page.get_by_role("button", name="Post", exact=True)
            target = None
            for i in range(post_buttons.count() - 1, -1, -1):
                btn = post_buttons.nth(i)
                if btn.is_visible() and not btn.is_disabled():
                    target = btn
                    break
            if target is None:
                raise RuntimeError("No enabled Post button found")
            target.click()
            page.wait_for_timeout(3500)

            # Verify on profile (profile feed loads asynchronously in wide viewports)
            page.goto(f"https://www.threads.com/@{HANDLE}", wait_until="domcontentloaded")
            probe = entry["long"].split("\n")[0][:55]
            try:
                page.wait_for_function(
                    "(needle) => document.body.innerText.includes(needle)",
                    arg=probe,
                    timeout=15000,
                )
                verified = "text verified"
            except Exception:
                verified = "text check timed out (post link logged)"
            link = page.locator(f'a[href^="/@{HANDLE}/post/"]').first
            href = link.get_attribute("href") if link.count() else None
            post_url = ("https://www.threads.com" + href) if href else f"https://www.threads.com/@{HANDLE}"
            log_post(entry, f"{post_url} | {verified}")
            print(
                f"Posted Day {entry['day']} ({entry['date']}) to @{HANDLE}: "
                f"{post_url} | image attached | {verified}"
            )
        finally:
            ctx.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

"""Collect a cross-disciplinary sample of public NCSS postings into SQLite."""
import argparse
import html
import json
import sqlite3
import sys
from collections import Counter
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib.error import URLError
from urllib.parse import urlencode
from urllib.request import urlopen

ROOT = "https://www.ncss.cn/student/jobs/"
# These are sampling directions, independent of the employer's industry.
DIRECTIONS = "护理 临床医学 康复 药学 教师 学前教育 特殊教育 社会工作 法务 会计 审计 金融 国际贸易 机械 电气 自动化 汽车 材料 化工 能源 环境 食品 农业 畜牧 园林 建筑 土木 测绘 物流 交通运输 酒店 旅游 新闻 编辑 翻译 设计 体育 软件 通信 电子 商务 行政 电力 光伏 风电 烘焙 食品检验 前厅 客房 口腔 中医 公共卫生 音乐 舞蹈 心理 水利 冶金 农艺 兽医 外贸 学徒 数控 前端 后端 算法 网络安全 运维 软件测试 数据分析 建筑设计 博物馆 档案 文物 地理 地质 海洋 航空 航运 生物制药 检验技师 影像技术 戏剧 摄影 动画 印刷 印染 纺织 种植 水产 林业 新媒体 广告 人力资源 保险 银行 商务英语 播音".split()


class Description(HTMLParser):
    def __init__(self):
        super().__init__()
        self.depth = 0
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if tag == "div" and (self.depth or "mainContent-geshi" in dict(attrs).get("class", "").split()):
            self.depth += 1
        if self.depth and tag in ("br", "p", "li"):
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if self.depth and tag == "div":
            self.depth -= 1

    def handle_data(self, data):
        if self.depth:
            self.parts.append(data)


def read(url):
    with urlopen(url, timeout=12) as response:
        return response.read().decode("utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("database")
    parser.add_argument("--per-direction", type=int, default=12)
    parser.add_argument("--directions", nargs="+", default=DIRECTIONS)
    args = parser.parse_args()
    db = sqlite3.connect(args.database)
    db.execute("CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, record TEXT NOT NULL)")
    now = datetime.now(timezone.utc).isoformat()
    for direction in args.directions:
        employers = Counter()
        try:
            query = urlencode(dict(jobName=direction, offset=1, limit=3 * args.per_direction))
            listings = json.loads(read(ROOT + "jobslist/ajax/?" + query))["data"]["list"]
            for item in listings:
                company = item["recName"]
                key = item["jobId"]
                if employers[company] >= 2 or direction not in item["jobName"]:
                    continue
                url = ROOT + key + "/detail.html"
                desc = Description()
                desc.feed(read(url))
                lines = [s.strip() for s in html.unescape("".join(desc.parts)).splitlines() if s.strip()]
                if len(" ".join(lines)) < 35:
                    continue
                title = html.unescape(item["jobName"])
                major = item.get("major") or ""
                job = dict(id="ncss-" + key, source="ncss", source_name="国家大学生就业服务平台",
                           source_job_id=key, source_url=url, company_name=company, title=title,
                           city=item["areaCodeName"], job_family=direction, responsibilities=lines,
                           requirements=[major] if major else [], skills=[], preferred_qualifications=[],
                           education_requirement=item["degreeName"], last_verified_at=now,
                           recruitment_type="实习" if "实习" in title else "校园平台发布",
                           published_at=datetime.fromtimestamp(item["publishDate"]/1000, timezone.utc).isoformat(),
                           retrieval_text="\n".join([title, company, direction, major, *lines]))
                db.execute("INSERT OR REPLACE INTO jobs VALUES (?,?)", (job["id"], json.dumps(job, ensure_ascii=False)))
                employers[company] += 1
                if sum(employers.values()) >= args.per_direction:
                    break
        except (URLError, TimeoutError) as error:
            print(direction, error, file=sys.stderr)
        db.commit()
        print(direction, sum(employers.values()), flush=True)


if __name__ == "__main__":
    main()

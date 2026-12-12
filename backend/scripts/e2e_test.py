"""端到端联调脚本：注册 → 发布 → 审核 → 检索 → 私信 → 意向 → 成交 → 互评 → 举报 → 统计。

前置：后端已在 127.0.0.1:8000 运行，且已灌入演示数据。
用法：py scripts/e2e_test.py
"""

from __future__ import annotations

import json
import random
import string
import sys
import urllib.error
import urllib.request

BASE = "http://127.0.0.1:8000"
API = BASE + "/api/v1"

passed = 0
failed = 0


def call(method: str, path: str, body=None, token: str | None = None, expect: int = 0):
    global passed, failed
    url = path if path.startswith("http") else API + path
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            raw = resp.read().decode()
            status = resp.status
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        status = e.code
    try:
        payload = json.loads(raw)
    except Exception:
        payload = {"raw": raw}

    ok = payload.get("code") == expect
    tag = "PASS" if ok else "FAIL"
    if ok:
        passed += 1
    else:
        failed += 1
    name = payload.get("message", "")
    print(f"[{tag}] {method:6} {path:52} http={status} code={payload.get('code')} {name}")
    if not ok:
        print("       -> " + json.dumps(payload, ensure_ascii=False)[:400])
    return payload.get("data")


def main() -> None:
    suffix = "".join(random.choices(string.digits, k=4))

    # 1. 健康检查
    call("GET", BASE + "/health")

    # 2. 学生登录
    stu = call("POST", "/auth/login", {"student_no": "20221101", "password": "123456"})
    stu_token = stu["token"]
    stu_id = stu["user"]["id"]

    # 3. 管理员登录
    adm = call("POST", "/admin/auth/login", {"student_no": "ADMIN001", "password": "123456"})
    adm_token = adm["token"]

    # 4. 注册新用户
    new_no = "2024" + suffix
    reg = call(
        "POST",
        "/auth/register",
        {
            "student_no": new_no,
            "real_name": "联调测试",
            "nickname": f"测试用户{suffix}",
            "email": f"test{suffix}@campus.edu.cn",
            "password": "abc123456",
            "college": "人工智能学院",
            "grade": "2024 级",
            "trade_place": "图书馆前",
        },
    )
    new_token = reg["token"]
    new_id = reg["user"]["id"]

    # 5. 发布商品（进入待审核）
    item = call(
        "POST",
        "/items",
        {
            "title": f"联调用二手显示器 {suffix}",
            "description": "端到端测试数据，可忽略。",
            "price": 199,
            "original_price": 699,
            "category": "数码电子",
            "condition": "轻微使用痕迹",
            "trade_place": "图书馆前",
            "image_urls": ["/images/items/101.jpg"],
        },
        token=new_token,
    )
    item_id = item["id"]
    assert item["status"] == "pending", item

    # 6. 审核队列可见 + 通过
    queue = call("GET", "/admin/items?status=pending", token=adm_token)
    assert any(x["id"] == item_id for x in queue["items"]), "审核队列里没有新商品"
    call("POST", f"/admin/items/{item_id}/review", {"action": "approve", "reason": ""}, token=adm_token)

    # 7. 检索能看到
    found = call("GET", f"/items?keyword={suffix}", token=stu_token)
    assert found["total"] >= 1, found

    # 8. 详情
    detail = call("GET", f"/items/{item_id}", token=stu_token)
    assert detail["status"] == "on_sale", detail

    # 9. 收藏
    call("POST", f"/items/{item_id}/favorite", {}, token=stu_token)
    favs = call("GET", "/me/favorites", token=stu_token)
    assert any(x["id"] == item_id for x in favs["items"]), favs

    # 10. 私信
    conv = call("POST", "/conversations", {"item_id": item_id}, token=stu_token)
    call("POST", f"/conversations/{conv['id']}/messages", {"content": "你好，这个还在吗？"}, token=stu_token)
    call("POST", f"/conversations/{conv['id']}/messages", {"content": "在的，图书馆前交易。"}, token=new_token)
    msgs = call("GET", f"/conversations/{conv['id']}/messages", token=stu_token)
    assert len(msgs["items"]) >= 2, msgs
    call("POST", f"/conversations/{conv['id']}/read", {}, token=stu_token)

    # 11. 交易意向
    trade = call("POST", "/trades", {"item_id": item_id, "note": "今天 18:00 图书馆前"}, token=stu_token)
    trade_id = trade["id"]
    assert trade["status"] == "intent", trade

    # 12. 卖家确认成交
    call("PATCH", f"/trades/{trade_id}", {"action": "confirm"}, token=new_token)
    # 13. 买家完成交割
    call("PATCH", f"/trades/{trade_id}", {"action": "complete"}, token=stu_token)

    # 14. 互评（双方各一次）
    call("POST", "/reviews", {"trade_id": trade_id, "rating": 5, "content": "沟通顺畅，成色如实。", "tags": ["描述相符", "准时"]}, token=stu_token)
    call("POST", "/reviews", {"trade_id": trade_id, "rating": 5, "content": "买家很爽快。", "tags": ["沟通顺畅"]}, token=new_token)
    # 重复评价应被拦截
    call("POST", "/reviews", {"trade_id": trade_id, "rating": 5, "content": "重复评价", "tags": []}, token=stu_token, expect=40901)

    # 15. 举报 + 管理员处置
    report = call("POST", "/reports", {"target_type": "item", "target_id": 101, "reason": "描述不实", "detail": "联调测试举报，可忽略。"}, token=stu_token)
    call("PATCH", f"/admin/reports/{report['id']}", {"status": "done", "result": "已核实并提醒卖家修改描述。"}, token=adm_token)

    # 16. 运营统计 / 日志 / 我的交易
    call("GET", "/admin/stats", token=adm_token)
    call("GET", "/admin/logs", token=adm_token)
    call("GET", "/me/trades?role=buy", token=stu_token)
    call("GET", f"/users/{new_id}/reviews", token=stu_token)

    # 17. 退出登录
    call("POST", "/auth/logout", {}, token=new_token)

    print(f"\n结果：通过 {passed} 项，失败 {failed} 项")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()

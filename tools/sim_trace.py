# 给 tools/check_rules.js 用：调策划部的 docs/关卡验证/sim.py（只读，不改它），
# 把 6 关的地图、参考答案每一回合的样子，再加上一批随机录像的每一回合，写成 JSON 打到屏幕上。
# 用法：python3 tools/sim_trace.py [每关随机几组，默认 300]
import json
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'docs', '关卡验证'))
import sim      # noqa: E402
import levels   # noqa: E402


def pos(lv, p):
    return p[0] * lv.w + p[1]


def trace(lv, recs):
    """跑最后一班（所有录像一起），每一回合记下机器人、箱子、开着的门、谁被挡住；不在过关时停，跑满步数"""
    k = len(recs)
    recs = [r.ljust(lv.steps, 'W') for r in recs]
    robots = [lv.docks[i + 1] for i in range(k)]
    boxes = frozenset(lv.boxes)
    opened = frozenset(sim.door_open_set(lv, robots, boxes, set()))
    turns, won_at = [], None
    for t in range(lv.steps):
        robots, boxes, opened, blocked = sim.step(lv, robots, boxes, opened, [r[t] for r in recs])
        turns.append({
            'robots': [pos(lv, p) for p in robots],
            'boxes': sorted(pos(lv, p) for p in boxes),
            'opened': sorted(pos(lv, p) for p in opened),
            'blocked': blocked,
        })
        if won_at is None and sim.won(lv, boxes):
            won_at = t + 1
    return {'recs': recs, 'turns': turns, 'wonAt': won_at, 'runResult': sim.run(lv, recs)}


def main():
    n_rand = int(sys.argv[1]) if len(sys.argv) > 1 else 300
    rng = random.Random(20261127)
    out = []
    for lv, sol in levels.LEVELS:
        rows = []
        for r in range(lv.h):
            row = ''
            for c in range(lv.w):
                p = (r, c)
                if p in lv.walls:
                    ch = '#'
                elif p in lv.boxes and p in lv.goals:
                    ch = '*'
                elif p in lv.boxes:
                    ch = 'o'
                elif p in lv.goals:
                    ch = 'x'
                elif p in lv.plates:
                    ch = lv.plates[p].lower()
                elif p in lv.doors:
                    ch = lv.doors[p]
                else:
                    ch = '.'
                    for k, d in lv.docks.items():
                        if d == p:
                            ch = str(k)
                row += ch
            rows.append(row)
        cases = []
        for i in range(n_rand):
            if i % 2 == 0:
                # 随便乱走
                n = rng.randint(1, lv.shifts)
                recs = [''.join(rng.choice('UDLRRW') for _ in range(lv.steps)) for _ in range(n)]
            else:
                # 参考答案改掉一两步：常常撞到门、箱子、别的机器人，最能查出规则细节
                recs = [list(r.ljust(lv.steps, 'W')) for r in sol]
                for _ in range(rng.randint(1, 3)):
                    s = rng.randrange(len(recs))
                    recs[s][rng.randrange(lv.steps)] = rng.choice('UDLRW')
                recs = [''.join(r) for r in recs]
            cases.append(trace(lv, recs))
        out.append({
            'name': lv.name, 'rows': rows, 'steps': lv.steps, 'shifts': lv.shifts,
            'sol': sol, 'ref': trace(lv, sol), 'cases': cases,
        })
    json.dump(out, sys.stdout)


if __name__ == '__main__':
    main()

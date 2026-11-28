# 换班机器人 关卡验证（策划部用）：照 docs/玩法方案-v0.2 的规则模拟，
# 1) 跑每关的参考答案，看能不能过；2) 把 n 个机器人放一起搜，看最少几个机器人、几步能过。
# 用法：python3 sim.py            （全部关卡）
#       python3 sim.py "2 Hold the Door"   （只看一关）
# 程序部写游戏规则时以这份为准：同一组录像，游戏里和这里的结果要一样。
import sys
from collections import deque

DIRS = {'U': (-1, 0), 'D': (1, 0), 'L': (0, -1), 'R': (0, 1), 'W': (0, 0)}


class Level:
    def __init__(self, name, rows, steps, shifts):
        self.name, self.steps, self.shifts = name, steps, shifts
        self.h, self.w = len(rows), max(len(r) for r in rows)
        self.walls, self.goals, self.plates, self.doors = set(), set(), {}, {}
        self.docks, self.boxes = {}, set()
        for r, row in enumerate(rows):
            for c, ch in enumerate(row.ljust(self.w, '#')):
                p = (r, c)
                if ch == '#':
                    self.walls.add(p)
                elif ch in '123':
                    self.docks[int(ch)] = p
                elif ch == 'o':
                    self.boxes.add(p)
                elif ch == 'x':
                    self.goals.add(p)
                elif ch == '*':  # 箱子已经在货车口上
                    self.goals.add(p); self.boxes.add(p)
                elif ch in 'abc':
                    self.plates[p] = ch.upper()
                elif ch in 'ABC':
                    self.doors[p] = ch
        assert len(self.docks) == shifts, (name, self.docks)


def door_open_set(lv, robots, boxes, prev_open):
    occ = set(robots) | boxes
    pressed = {lv.plates[p] for p in lv.plates if p in occ}
    res = set()
    for p, d in lv.doors.items():
        if d in pressed or (p in prev_open and p in occ):
            res.add(p)
    return res


def step(lv, robots, boxes, opened, moves):
    """robots: list of positions (oldest first). moves: list of move chars. returns new state + blocked flags"""
    robots, boxes = list(robots), set(boxes)
    blocked = []
    def free(p):
        return p not in lv.walls and (p not in lv.doors or p in opened)
    for i, m in enumerate(moves):
        if m == 'W':
            blocked.append(False); continue
        dr, dc = DIRS[m]
        cur = robots[i]
        nxt = (cur[0] + dr, cur[1] + dc)
        ok = False
        if free(nxt) and nxt not in robots:
            if nxt in boxes:
                beyond = (nxt[0] + dr, nxt[1] + dc)
                if free(beyond) and beyond not in robots and beyond not in boxes:
                    boxes.remove(nxt); boxes.add(beyond); ok = True
            else:
                ok = True
        if ok:
            robots[i] = nxt
        blocked.append(not ok)
    opened = door_open_set(lv, robots, boxes, opened)
    return robots, frozenset(boxes), frozenset(opened), blocked


def won(lv, boxes):
    return lv.goals <= boxes


def run(lv, recs, verbose=False):
    """recs: list of move strings, one per shift. simulate the last shift (all robots). returns turn won or None"""
    k = len(recs)
    recs = [r.ljust(lv.steps, 'W') for r in recs]
    assert all(len(r) == lv.steps for r in recs), recs
    robots = [lv.docks[i + 1] for i in range(k)]
    boxes = frozenset(lv.boxes)
    opened = frozenset(door_open_set(lv, robots, boxes, set()))
    for t in range(lv.steps):
        robots, boxes, opened, blocked = step(lv, robots, boxes, opened, [r[t] for r in recs])
        if verbose and any(blocked):
            print(f'  turn {t+1}: blocked robots', [i + 1 for i, b in enumerate(blocked) if b])
        if won(lv, boxes):
            return t + 1
    return None


def joint_solve(lv, n):
    """最后一班里每个机器人的录像都是随便录的一串，所以 n 个机器人一起搜，
    就能准确判断「n 个机器人能不能过」。返回最短的一组录像或 None"""
    import itertools
    robots = tuple(lv.docks[i + 1] for i in range(n))
    boxes = frozenset(lv.boxes)
    opened = frozenset(door_open_set(lv, robots, boxes, set()))
    start = (robots, boxes, opened)
    q = deque([(start, 0, ('',) * n)])
    seen = {(start, 0)}
    combos = list(itertools.product('UDLRW', repeat=n))
    while q:
        (rb, bx, op), t, paths = q.popleft()
        if t == lv.steps:
            continue
        for ms in combos:
            nr, nb, no, _ = step(lv, rb, bx, op, list(ms))
            np_ = tuple(p + m for p, m in zip(paths, ms))
            if won(lv, nb):
                return np_, t + 1
            key = ((tuple(nr), nb, no), t + 1)
            if key not in seen:
                seen.add(key)
                q.append(((tuple(nr), nb, no), t + 1, np_))
    return None


if __name__ == '__main__':
    import levels
    only = sys.argv[1:] 
    for lv, sol in levels.LEVELS:
        if only and lv.name not in only:
            continue
        print(f'== {lv.name}  ({lv.w}x{lv.h}, steps {lv.steps}, shifts {lv.shifts})')
        t = run(lv, sol, verbose=True)
        print('  intended', sol, '-> won at turn', t)
        for n in range(1, lv.shifts + 1):
            r = joint_solve(lv, n)
            print(f'  {n} robot(s):', r)

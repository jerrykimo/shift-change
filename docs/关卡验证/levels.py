# 换班机器人 6 关（策划部 v0.2）。图例和规则见 docs/玩法方案-v0.2；每关后面是一组参考答案（每班一串）
# U上 D下 L左 R右 W原地等；短于步数的后面自动补 W（等于按 Shift 提前下班）
from sim import Level

L = []

L.append((Level('1 First Day', [
    '#######',
    '#.....#',
    '#1.o.x#',
    '#.....#',
    '#######',
], steps=6, shifts=1), ['RRR']))

L.append((Level('2 Hold the Door', [
    '#########',
    '#1.a#...#',
    '#2..A.ox#',
    '#########',
], steps=6, shifts=2), ['RR', 'RRRRR']))

L.append((Level('3 Clock Out', [
    '############',
    '#1a......b.#',
    '############',
    '#2.A...B.ox#',
    '############',
], steps=11, shifts=2), ['RRRRRRRR', 'RRRRWWWRRRR']))

L.append((Level('4 Night Crew', [
    '###########',
    '#a...1...b#',
    '#####2#####',
    '#####3#####',
    '#####A#####',
    '#####B#####',
    '#####o#####',
    '#####x#####',
    '###########',
], steps=7, shifts=3), ['LLLL', 'URRRR', 'WWWWDDD']))

L.append((Level('5 Short Staffed', [
    '###########',
    '#a.o.1...b#',
    '#####2#####',
    '#####.#####',
    '#####A#####',
    '#####B#####',
    '#####o#####',
    '#####x#####',
    '###########',
], steps=11, shifts=2), ['LLLRRRDDDDD', 'URRRR']))

L.append((Level('6 Last Truck', [
    '###########',
    '#a..132..b#',
    '####.#.####',
    '####A#B####',
    '#x.o...o.x#',
    '###########',
], steps=10, shifts=3), ['WWRRDDDRR', 'RRR', 'WRDDDLLLL']))

# 11-28 加：第 7、8 关（方案 v0.3）
L.append((Level('7 Jammed', [
    '#########',
    '#a.....b#',
    '####1####',
    '####2####',
    '####.####',
    '####o####',
    '####A####',
    '####B####',
    '####x####',
    '#########',
], steps=12, shifts=2), ['ULLLRRRRRR', 'DWWWDWWWWWDD']))

L.append((Level('8 Graveyard Shift', [
    '###########',
    '#a...1...b#',
    '#####2#####',
    '#####o#####',
    '#####A#####',
    '#3B.....x##',
    '###########',
], steps=13, shifts=3), ['RRRRLLLLDDD', 'ULLLL', 'WWWWRWWWRRRRR']))

LEVELS = L

# Render Benchmark Baseline (`nautilus-spiral`)

> 脱敏发版性能快照（仅含运行时版本、架构、提交号与数值指标；无个人路径或主机信息）。

## Snapshot · `2.13.13` (`d128e45`)

- **Date**: 2026-12-26
- **Environment**: `Darwin arm64` · Node `v24.12.0`
- **Command**: `npm run bench:render -- --runs=3 --warmup=1`
- **Artifacts**: `main.js` `1961.0 KiB` / `styles.css` `176.5 KiB` / `nautilus-core.js` `557.9 KiB`
- **Equivalence**: `allPassed=true`（12/12 非空产物与全有限坐标断言通过，0 `NaN`/`Infinity`）

| Scenario | Phase | Median (ms) | P95 (ms) | IQR (ms) | Elements | Budget (16.67ms) |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| `t30-cold-2d-scene` | cold | 1.966 | 3.361 | 0.803 | 28 | COLD |
| `t30-cold-25d-scene` | cold | 2.615 | 2.808 | 0.193 | 184 | COLD |
| `t30-cold-2d-layout` | cold | 0.482 | 0.552 | 0.122 | 31 | COLD |
| `t30-cold-25d-skeleton` | cold | 0.206 | 0.477 | 0.155 | 54 | COLD |
| `t30-cam-25d-slices` | camera-only | 0.586 | 3.657 | 1.764 | 153 | OK |
| `t30-cam-25d-mesh` | camera-only | 3.630 | 4.092 | 1.248 | 184 | OK |
| `t120-cold-2d-scene` | cold | 6.121 | 13.535 | 5.080 | 117 | COLD |
| `t120-cold-25d-scene` | cold | 12.930 | 16.881 | 2.945 | 1638 | COLD |
| `t120-cold-2d-layout` | cold | 1.072 | 1.137 | 0.074 | 173 | COLD |
| `t120-cold-25d-skeleton` | cold | 1.388 | 2.006 | 0.385 | 683 | COLD |
| `t120-cam-25d-slices` | camera-only | 4.271 | 4.769 | 0.412 | 1510 | OK |
| `t120-cam-25d-mesh` | camera-only | 7.372 | 7.378 | 0.685 | 1638 | OK |

> 噪声提示：上述 `runs=3, warmup=1` 采自 `verify:full` 快速模式，发版比对建议固定相同机器与 `--runs=9 --warmup=3` 复跑。

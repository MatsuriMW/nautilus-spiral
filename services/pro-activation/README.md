# Nautilus Spiral Pro 在线授权

新订单用支付交易号和购买邮箱分配一份 `NSR-` 兑换码。相同订单重试时返回原码，买家或更新截止日冲突时停止发码。旧的 `NSPRO-` 激活码沿用离线授权。

买家收到邮箱验证码后，可登记两台设备。多库共用机器本地的设备标识和授权。丢失旧设备时，在新设备上用购买邮箱验证后选择解绑即可换机。Pro 打开时会验证在线授权，运行中的复盘面板与 2.5D 主螺旋每 30–35 分钟（含随机抖动）复查一次，离线/异常状态在交互时最多 55 秒后重试，打开面板或授权弹窗时即时校验。免费排程和日记功能可离线使用。

## 限流与 Creem 自动发货

- **按 IP 限流与重试头**：`nautilus-license` 对同一 IP 按固定时间窗限流（`request` 每 10 分钟 10 次、`verify` 每 10 分钟 30 次、其余动作每分钟 120 次），超限与单码 `resend_wait`（60 秒冷却）均返回 `429` 及 `Retry-After` 头。
- **Creem Webhook 发货与退款作废**：`checkout.completed` 使用 `pending:<token>`（5 分钟租约）→ 永久 `sent` 两态标记（向后兼容旧 `"1"` 键），调用 Resend 时携带 `Idempotency-Key` 防止超时重放发重邮件；发信失败时记录 30 天故障元数据键 `nautilus:pro:v1:delivery_failed:creem:<orderId>`（不含邮箱与兑换码），待后续重试成功自动清理。`refund.created` 与 `dispute.created` 自动按 `creem:<orderId>` 作废对应兑换码并拒绝后续重发。

## 部署

Vercel 的入口是 `api/nautilus-license.mjs`。将此目录作为函数项目根目录部署，然后把 `https://matsuri.site/api/nautilus-license` 指向该函数。应用和签发脚本均以这个地址为准。

| 服务端环境变量 | 用途 |
| --- | --- |
| `KV_REST_API_URL`、`KV_REST_API_TOKEN` | Upstash Redis。现有的 `UPSTASH_REDIS_REST_URL`、`UPSTASH_REDIS_REST_TOKEN` 名称也可使用 |
| `NAUTILUS_LICENSE_SECRET` | 至少 32 字符的随机密钥，保持持久，轮换会影响已分配兑换码和设备凭据 |
| `NAUTILUS_LICENSE_ADMIN_TOKEN` | 独立的随机签发令牌，至少 32 字符 |
| `RESEND_API_KEY`、`NAUTILUS_LICENSE_FROM` | 发送验证码的 Resend 服务和已验证发件地址 |

## 人工发码

核实到账后，在本机密钥环境下运行签发脚本（macOS 可从钥匙串 `nautilus-spiral-online-admin` 自动读取管理令牌）。国内和海外渠道都使用同一订单登记服务，订单号带上收款平台前缀。

```sh
node scripts/issue-license.mjs issue-online --order wechat:PAYMENT-ID --buyer buyer@example.com
```

将输出的兑换码发给订单邮箱。补发时使用原订单号和邮箱。默认更新期为 183 天，约定明确的到期日时可传 `--until YYYY-MM-DD`。

退款或拒付时可作废对应在线兑换码（写入 `revoked` 墓碑并清空已绑设备；`check` 返回 `401 device_unbound` 使已绑客户端在联网复查时立即锁定，同时阻止同订单号再次签发），传入 `--ledger` 可同步更新台账：

```sh
node scripts/issue-license.mjs revoke-online --order wechat:PAYMENT-ID --reason refund --ledger path/to/issued-ledger.jsonl
```

也支持传 `--code NSR-...` 直接按兑换码作废。

上线验收包含一笔测试订单的重复签发、第三台设备拒绝、解绑换机和原设备联网后失效。正式验证码发件地址由部署环境提供。

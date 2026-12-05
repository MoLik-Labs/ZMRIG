# Kế hoạch dài hạn: ZMRIG OS

> Trạng thái: kế hoạch triển khai, chưa phải tuyên bố sản phẩm hoàn thiện.
> Phạm vi: ISO live, cài lên đĩa, cập nhật/rollback, provisioning, hiệu năng,
> bảo mật, hỗ trợ phần cứng và phát hành. Mỗi mục chỉ được đánh dấu xong khi có
> bằng chứng kiểm thử hoặc đo đạc được lưu trong CI/release.

ZMRIG OS đã có nền tảng đáng kể: build ISO x86-64-v2/v3, GRUB BIOS/UEFI,
initramfs và rootfs read-only, wizard/config setup, các mode CPU, huge pages,
thermal guard, `doctor`, autotune, tùy chọn cài disk, A/B slot, rollback, updater,
fleet check-in và unit/control tests. Kế hoạch dưới đây **không viết lại** các
phần đó. Công việc còn lại là chứng minh toàn luồng trên ảnh phát hành và phần
cứng thật, khóa các đường lỗi an toàn, làm cho việc setup/recovery dễ dự đoán,
rồi mới gọi sản phẩm là hoàn thiện.

## Nguyên tắc và định nghĩa hoàn tất

1. **Không có “nhanh nhất trên mọi máy”.** `max`, `balanced`, `eco`, `safe` và
   `light` là các lựa chọn có đánh đổi. Không tự ép xung, ghi MSR hoặc thay đổi
   firmware; không bật một thiết lập chỉ vì nó cải thiện một benchmark đơn lẻ.
2. **Mặc định không phá hủy.** ISO live không ghi lên disk. Cài đặt, format,
   update slot và thay đổi boot phải preview được, xác thực target, yêu cầu xác
   nhận rõ ràng và có đường phục hồi được kiểm thử.
3. **Wallet là bí mật.** Không đưa wallet vào URL, telemetry, log, crash report,
   CI output hoặc fleet command. Mọi hình thức provisioning phải được threat
   model cho boot args, process list, GRUB environment, USB, backup và disk.
4. **Đo trên phần cứng thật.** Hashrate chỉ được công bố kèm model CPU, RAM,
   engine/version, thuật toán, mode, threads, nhiệt độ, công suất nếu đo được,
   thời lượng warm-up/run và nguồn dữ liệu. Không dùng kết quả VM làm con số
   quảng bá.
5. **Release phải tái hiện và xác minh được.** Mỗi ISO có manifest, SHA-256,
   thông tin toolchain/base/kernel, channel và kiến trúc. Hash phát hiện hỏng
   file; xác thực chữ ký phát hành là mục tiêu bảo mật riêng, không được đánh
   đồng hai khái niệm.
6. **Không deploy thay production nếu chưa được cho phép.** Pull request, GitHub
   Pages và release vẫn cần phê duyệt theo quy trình hiện có.

“Hoàn tất” nghĩa là tất cả P0/P1 dưới đây đạt tiêu chí chấp nhận, không còn lỗi
P0/P1 mở, ISO phát hành vượt qua matrix CI và smoke tests trên thiết bị vật lý,
và runbook/recovery đã được người khác ngoài tác giả làm theo thành công.

## Trạng thái hiện tại và debug baseline

Đã chạy trong checkout hiện tại:

- `bash os/build-iso.sh --self-check`: **passed**.
- `os/tests/control.sh`: **306 passed, 0 failed**.
- `os/tests/plan.sh`: **127 passed, 0 failed**.
- `os/tests/usb-config.sh`: **passed**.
- `os/tests/boot-artifacts.sh`: **passed** (gzip, zstd, lỗi đầu vào).
- `os/tests/fleet.sh`: **32 passed, 0 failed**.
- `bash os/build-iso.sh --plan`: **passed**, chỉ in kế hoạch, không build.

Chưa xác nhận trong phiên này: build ISO đầy đủ, boot ISO bằng QEMU, boot/install
trên máy vật lý, tốc độ hash/công suất dài hạn, firmware trên các NIC/Wi-Fi thật,
và thao tác cập nhật/rollback sau khi mất điện. Host này không có `shellcheck`,
`qemu-system-x86_64`, `xorriso`, `mksquashfs` hoặc Zig trong PATH; vì thế không
được suy diễn từ unit tests rằng ISO phát hành đã chạy được. Workflow OS hiện đã
có self-check/control tests, hai kiến trúc build và QEMU smoke cho x86-64-v3;
roadmap yêu cầu mở rộng bằng test evidence, không thay thế các gate đó.

## P0 — Release gate và sự thật của artifact

**Mục tiêu:** mỗi release artifact có thể được xác định, tải, xác minh và boot; lỗi
build phải giải thích được mà không cần đoán.

- Pin/ghi lại phiên bản Alpine đã resolve, kernel package/revision, Zig, GCC,
  GRUB, squashfs-tools và tham số build vào manifest; cache không được làm thay
  đổi bytes hoặc giấu thay đổi upstream.
- Làm manifest có schema/version, architecture, channel, source commit, build
  timestamp có quy tắc rõ, checksum, base/kernel/toolchain và feature flags.
  Validate manifest trước upload và sau download.
- Bổ sung chữ ký số cho manifest/release artifacts: khóa ký chỉ ở release
  workflow; public key trong image; test chữ ký sai, thiếu, hết hạn/rollback theo
  policy và key rotation. Không coi SHA-256 tải cùng host là xác thực nguồn.
- Kiểm thử cả artifact tải từ release (không chỉ file local): verify checksum,
  signature, architecture, nội dung manifest và link HTTP; kiểm thử manifest
  stable/beta không lẫn channel.
- Tạo SBOM tối thiểu và báo cáo package/license; scan CVE có policy phân loại,
  grace period và waiver có người chịu trách nhiệm. Không block release dựa trên
  scanner noisy nếu chưa có quy trình triage.
- Giữ build log/size report theo step; failure summary phải chứa command/phase,
  lỗi gốc và tail có ngữ cảnh. Không để secrets hoặc wallet trong log.
- Hoàn chỉnh build matrix: BIOS/UEFI, v2/v3, kernel mặc định/VM, firmware
  minimal/all; build tất cả cấu hình hỗ trợ hoặc ghi rõ cấu hình nào chỉ là
  experimental.

**Exit criteria:** release candidate tải được từ GitHub, chữ ký và checksum được
xác minh độc lập, metadata chỉ ra chính xác source/toolchain, cả hai kiến trúc
build, QEMU smoke đạt, không còn lỗi channel/asset/release manifest.

## P0 — Safety, provisioning và cài đặt

**Mục tiêu:** người mới từ ISO đến mining hợp pháp/an toàn; không xóa nhầm ổ, lộ
wallet hoặc khởi động mining ngoài ý muốn.

- Vẽ lại threat model cho live USB, disk install, firstboot, SSH, mining API,
  fleet, update và local console. Ghi dữ liệu nhạy cảm nào nằm ở đâu, ai đọc
  được và bị xóa khi nào.
- Audit đường wallet hiện có, đặc biệt kernel command line/GRUB, `/proc/cmdline`,
  process args, `doctor`, status, export, logs, crash output và fleet payload.
  Ưu tiên provisioning file trên media có permission chặt; tài liệu không hướng
  người dùng phổ thông nhập secret vào boot args. Nếu còn hỗ trợ boot args cho
  môi trường lab, cảnh báo exposure rõ và không echo giá trị.
- Firstboot có các bước: xác nhận hardware/network, nhập/nhận config an toàn,
  validate checksum wallet (với Monero), hiển thị pool/fee/mode, preview, xác
  nhận bắt đầu mining; có thể chọn `nostart`. Giữ hỗ trợ JSON/Ventoy nhưng chỉ
  chấp nhận schema/field allowlist và giới hạn kích thước.
- Wi-Fi: hỗ trợ WPA2/WPA3 theo khả năng stack, không lưu passphrase dạng rõ nếu
  có thể dùng PSK; quyền file `0600`, xóa secret khỏi logs, kiểm tra reconnect,
  DHCP, DNS, NTP và captive/unreachable networks. Ghi rõ giới hạn WPA3/hardware.
- Disk installer: preview chính xác device model/serial/size/partition, chặn
  boot media, mounted/system disks và removable ambiguity; yêu cầu nhập lại tên
  device để xác nhận destructive operation. Test GPT, BIOS/UEFI, NVMe/SATA/USB,
  disk 4Kn và lỗi giữa từng bước; sau mất điện không được báo thành công giả.
- Cài xong: verify toàn bộ bytes/config/boot entry, kiểm tra reboot thực, giữ log
  không chứa secret; runbook cho boot rescue/reinstall và sao lưu config.
- SSH/API: off hoặc chỉ local/trusted LAN mặc định; xác thực token mạnh, không
  bind public interface vô tình, firewall/ACL và rate limit; `doctor` cảnh báo
  rõ API/SSH mở. Đổi mật khẩu/token phải được hướng dẫn.

**Exit criteria:** người thử nghiệm độc lập cài live và disk trên thiết bị thử,
khôi phục từ thao tác sai/mất điện giả lập mà không mất dữ liệu của disk khác;
security test xác nhận wallet không xuất hiện ở các bề mặt log/args/telemetry đã
audit.

## P1 — Hiệu năng, nhiệt và độ bền

**Mục tiêu:** chọn hiệu năng tối đa cho máy cụ thể mà không hứa số chung, không làm
máy quá nhiệt và không làm giảm khả năng điều khiển.

- Xây benchmark harness offline/CI để ghi cấu hình đầy đủ và JSON kết quả. So
  sánh v2/v3, engine, threads/affinity, mode, 2 MiB/1 GiB pages, THP, NUMA,
  isolation và tuning; lặp tối thiểu ba lần, warm-up ổn định, lưu median/range.
- Thêm hardware matrix có đại diện Intel/AMD, SMT on/off, NUMA, RAM sát ngưỡng,
  CPU cũ v2 và AVX2 v3. Không coi QEMU là benchmark.
- Thermal guard: xác minh cảm biến chọn đúng trên nhiều board, xử lý missing/
  invalid readings fail-safe, hysteresis/debounce, shutdown/recovery và log
  event; test với sensor giả lập và tối thiểu một thiết bị vật lý mỗi họ.
- Power: phân biệt package power với wall power; chỉ công bố H/s/W khi đo meter
  ngoài hoặc sensor đã hiệu chuẩn. Thêm watt target mode nhưng không tự ghi BIOS
  hay giới hạn nhiệt nguy hiểm.
- Kiểm thử uptime 72 giờ tối thiểu: supervisor restart, memory use, journal/log
  rotation, thermal cycles, network loss/reconnect, NTP drift, disk/USB full,
  pool outage và reboot recovery. Xác minh không có tăng trưởng log vô hạn.
- Giữ `safe`/`eco` lựa chọn rõ ràng; tuning không tự nâng threads/priority khi
  người dùng đã đặt thủ công. Autotune phải có timeout, min samples, kiểm tra
  nhiệt và lưu baseline có ngày/machine ID không chứa định danh nhạy cảm.

**Exit criteria:** mỗi cấu hình mặc định có lý do và kết quả benchmark tái lập;
không hồi quy hiệu năng vượt ngưỡng đã định (đề xuất 5% median trên cùng host),
thermal safety tests qua, test dài ngày không có restart loop/leak.

## P1 — Updates, recovery và fleet

**Mục tiêu:** update có thể tin cậy, rollback hữu ích, fleet dễ vận hành nhưng
không trở thành đường điều khiển không xác thực.

- Kiểm tra state machine A/B end-to-end: download vào slot inactive, signature,
  hash, space, fsync, boot default switch, health confirmation, rollback sau
  boot loop. Inject kill/power loss ở từng write boundary.
- Chống downgrade theo policy có chủ đích; giữ recovery path khi release mới
  lỗi; kiểm tra manifest cũ/tương thích migration và disk đầy.
- Tách update miner khỏi update OS; staged rollout theo cohort, concurrency
  limit, maintenance window, pause/stop, health gate và cancel/rollback từ server.
- Fleet commands phải allowlist, có audit trail, idempotency, expiry và chống
  replay. Không truyền wallet về server/bot; remote set wallet không hiển thị
  lại secret. Enrolment phải xác thực người sở hữu device, rotate/revoke key.
- Thêm dashboard/runbook báo stale check-in, nhiệt, version drift, failed
  update, disk space, hash rate unavailable và network failure mà không làm lộ
  thông tin nhạy cảm.

**Exit criteria:** test server stub + test server thật trên staging, rollback
được xác minh khi binary/OS lỗi, update interrupted không làm máy unbootable,
remote command security review đạt.

## P2 — Tương thích phần cứng, trải nghiệm và vận hành

- Công bố support matrix: x86-64-v2/v3, BIOS/UEFI, minimum RAM, RAM khuyến nghị,
  GPU/thiết bị không được hỗ trợ, NIC/Wi-Fi families, NVMe/SATA/USB và trạng
  thái kiểm thử. Có trang known issues theo model/revision.
- Thu thập hardware IDs tối thiểu (chỉ local hoặc opt-in) cho `doctor --json`;
  không tự upload. Thêm export support bundle đã redact wallet, token, keys,
  Wi-Fi và public IP theo mặc định.
- Làm onboarding keyboard/headless nhất quán: HDMI/serial console, SSH bootstrap,
  network fallback, timezone/NTP, localization EN/VI, keyboard layout và recovery
  menu. Không để ngôn ngữ/setup ảnh hưởng mining config.
- Tối ưu size/boot time sau khi có baseline: module/firmware allowlist theo
  hardware, compression trade-off, boot timing; mọi cắt giảm phải giữ fallback
  media và network support được liệt kê.
- Tách release checklist, operator guide, troubleshooting decision tree, backup
  & restore, upgrade/rollback và incident/key-rotation procedure.
- Chạy accessibility/usability review cho site docs và firstboot: bàn phím,
  tương phản, ngôn ngữ rõ, lệnh copy an toàn, cảnh báo lệnh ghi disk.

**Exit criteria:** support matrix không có feature ngầm hứa hẹn; thử nghiệm
first-time setup/upgrade/recovery bởi người chưa tham gia phát triển hoàn thành
không cần trợ giúp trực tiếp.

## Thứ tự triển khai và phân tách công việc

### Sprint 0 — Baseline (không thay đổi hành vi production)

1. Lưu artifact/manifest của từng build và lập inventory dependency/secret/data.
2. Viết test plan phần cứng + biểu mẫu benchmark; chọn máy đại diện và cách đo.
3. Mở issue riêng cho từng finding; không gộp thay đổi OS destructive với UI/docs.

### Sprint 1 — Release integrity + CI

1. Chuẩn hóa schema manifest và validator.
2. Thêm artifact download/verify tests, QEMU smoke cho từng boot mode khả thi.
3. Bổ sung code signing theo quy trình key-management đã review.

### Sprint 2 — Safety + first boot/install

1. Threat-model và audit secret surfaces trước khi đổi provisioning.
2. Làm destructive-operation gate + fault injection installer.
3. Thử trên hardware BIOS/UEFI và restore path.

### Sprint 3 — Benchmark + thermal/stability

1. Chạy baseline trước tuning; lưu thô kết quả và môi trường.
2. Fix correctness/thermal issues; thay đổi performance chỉ sau phép đo.
3. Bắt đầu 72-hour soak trên ít nhất hai cấu hình CPU/RAM.

### Sprint 4 — A/B update + fleet hardening

1. Fault-inject update/rollback; ký artifacts.
2. Security review remote commands, enrolment, token rotation và audit.
3. Staged rollout trên nhóm rig staging trước production.

### Sprint 5 — RC và hoàn tất

1. Freeze feature; chạy toàn bộ CI, hardware matrix, soak và usability review.
2. Kiểm kê docs EN/VI, manifest/assets/download links, support matrix và release
   notes.
3. Phát hành RC, thu lỗi có consent, xử lý P0/P1; chỉ sau đó tuyên bố stable.

Mỗi sprint cần PR nhỏ, checklist acceptance và kết quả test đi kèm. Không xóa
hoặc thay site/ISO production trong quá trình thử. Workflow Pages và OS release
chỉ chạy theo chính sách repository; không bật deploy/release thủ công khi chưa
được ủy quyền.

## Checklist release candidate

- [ ] P0 release-integrity và signature validation hoàn tất.
- [ ] P0 wallet/secret threat-model và redaction tests hoàn tất.
- [ ] Live boot: x86-64-v2/v3, BIOS/UEFI; firstboot, `nostart`, networking/NTP.
- [ ] Installer: SATA/NVMe/USB; dry-run, typed confirmation, read-back verify,
      unplug/power-loss recovery, BIOS/UEFI reboot.
- [ ] Updates: miner + OS, stable/beta, invalid signature/hash, downgrade,
      full disk, interrupted write, rollback.
- [ ] Hardware: Intel/AMD, SMT, NUMA, minimum/recommended RAM, nhiệt/cảm biến.
- [ ] Performance report có raw samples, metadata và phép đo watt đủ tin cậy.
- [ ] 72-hour soak và reboot/reconnect/failure recovery đạt.
- [ ] Docs EN/VI, checksums/signatures, sitemap/download/known issues đúng.
- [ ] Support bundle đã redact; recovery/operator runbook được người mới chạy.
- [ ] P0/P1 issue count bằng 0; owner phê duyệt release và deployment.

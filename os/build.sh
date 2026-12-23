#!/usr/bin/env bash
# Arma las imágenes de Blackline OS. Uso: os/build.sh [x86_64|aarch64|raspi]
# Necesita cargo, g++ (o aarch64-linux-gnu-g++), cpio, zstd y kmod; para la ISO, grub-mkrescue, xorriso y mtools; para raspi, mtools y dosfstools.
# El núcleo y el firmware son paquetes de Ubuntu 24.04 sin modificar; ver README.md.
set -euo pipefail
cd "$(dirname "$0")"
NAME="${1:-$(uname -m)}"; ARCH=$([ "$NAME" = raspi ] && echo aarch64 || echo "$NAME"); TARGET="$ARCH-unknown-linux-gnu"; DEB=$([ "$ARCH" = aarch64 ] && echo arm64 || echo amd64)
OUT="out/$NAME"; ROOT="$OUT/root"; KERN="${KERNEL_DEBS:-$OUT/kernel-debs}"; CARGO="${CARGO:-cargo}"
rm -rf "$ROOT" "$OUT/kernel"; mkdir -p "$ROOT"/{dev,proc,sys,run,tmp,data,lib/drivers,lib/modulos} "$OUT/kernel" "$KERN"
if ! ls "$KERN"/linux-image-*.deb >/dev/null 2>&1; then
  dep() { apt-cache depends "$1:$DEB" | awk -v p="^$2-[0-9]" '/Depends:/{n=$2; sub(/:.*/,"",n); if (n ~ p) {print n; exit}}'; }
  img=$(dep "$([ "$NAME" = raspi ] && echo linux-image-raspi || echo linux-image-virtual)" linux-image); ver=${img#linux-image-}
  (cd "$KERN" && apt-get download "$img:$DEB" "linux-modules-$ver:$DEB" $([ "$NAME" = raspi ] && echo "linux-firmware-raspi:$DEB" || echo "linux-modules-extra-$ver:$DEB"))
fi
for d in "$KERN"/*.deb; do dpkg-deb -x "$d" "$OUT/kernel"; done
VER=$(ls "$OUT/kernel/lib/modules"); cp "$OUT"/kernel/boot/vmlinuz-* "$OUT/vmlinuz"; chmod 644 "$OUT/vmlinuz"
if [ "$ARCH" = aarch64 ] && gzip -t "$OUT/vmlinuz" 2>/dev/null; then gunzip -c "$OUT/vmlinuz" > "$OUT/Image"; mv "$OUT/Image" "$OUT/vmlinuz"; fi

RUSTFLAGS="-C target-feature=+crt-static ${RUSTFLAGS:-}" "$CARGO" build --release --locked --target "$TARGET" ${TARGET_DIR:+--target-dir "$TARGET_DIR"}
BIN="${TARGET_DIR:-target}/$TARGET/release"; install -m755 "$BIN/blos" "$ROOT/init"
CXX=$([ "$(uname -m)" = "$ARCH" ] && echo g++ || echo "$ARCH-linux-gnu-g++")
for m in modules/*/; do id=$(basename "$m"); d="$ROOT/lib/modulos/$id"; mkdir -p "$d"; install -m644 "$m/module.json" "$d/"
  if [ -f "$m/main.cpp" ]; then "$CXX" -std=c++17 -Os -s -static -Wall -Wextra -Werror -o "$d/$id" "$m/main.cpp"; else install -m755 "$BIN/$id" "$d/$id"; fi; done

# Controladores: se cargan los que el equipo tenga; el resto queda sin efecto. En orden, con sus dependencias.
depmod -b "$OUT/kernel" "$VER"; : > "$ROOT/lib/drivers/order"
for d in intel-lpss-pci pinctrl-{alderlake,broxton,cannonlake,geminilake,icelake,jasperlake,meteorlake,sunrisepoint,tigerlake} i2c-designware-platform i2c-designware-pci spi-pxa2xx-platform spi-pxa2xx-pci i2c-brcmstb i2c-bcm2835 \
  bcm2708_fb virtio-gpu bochs vmwgfx hyperv_drm vc4 v3d panel-raspberrypi-touchscreen rpi-panel-attiny-regulator rpi-panel-v2-regulator edt-ft5x06 goodix_ts raspberrypi-ts \
  xhci-pci-renesas xhci-pci xhci-plat-hcd ehci-pci ohci-pci dwc2 dwc3 usbhid hid-generic hid-multitouch hid-apple bcm5974 applespi hid-magicmouse hid-logitech-dj hid-logitech-hidpp hid-hyperv hyperv-keyboard i2c-hid-acpi i2c-hid-of elan_i2c psmouse virtio_input \
  vmd ahci nvme usb-storage uas mmc_block sdhci-pci sdhci-acpi sdhci-brcmstb bcm2835-mmc vmw_pvscsi hv_storvsc isofs exfat nls_iso8859-1 ftdi_sio cp210x ch341 pl2303 cdc-acm rtc-pl031 rtc-rpi; do
  modprobe -d "$OUT/kernel" -S "$VER" --show-depends "$d" 2>/dev/null | awk '$1=="insmod"{print $2}' | while read -r ko; do
    n=$(basename "$ko" | sed 's/\.zst$//'); grep -qx "$n" "$ROOT/lib/drivers/order" && continue
    case "$ko" in *.zst) zstd -dqc "$ko" > "$ROOT/lib/drivers/$n";; *) cp "$ko" "$ROOT/lib/drivers/$n";; esac; echo "$n" >> "$ROOT/lib/drivers/order"; done || true
done
(cd "$ROOT" && find . -print0 | sort -z | cpio --null -o -H newc --owner=0:0 --quiet) | zstd -19 -qf -o "$OUT/initramfs.zst"
OPTS="quiet loglevel=3 vt.global_cursor_default=0"

if [ "$NAME" = raspi ]; then # imagen de tarjeta: arranque FAT32; la partición de datos la crea el sistema al encender por primera vez
  B="$OUT/boot"; FW="$OUT/kernel/lib/firmware/$VER/device-tree"; rm -rf "$B"; mkdir -p "$B/overlays"
  cp "$OUT"/kernel/usr/lib/linux-firmware-raspi/* "$B/"; cp "$OUT/kernel/usr/share/doc/linux-firmware-raspi/copyright" "$B/LICENCIA-firmware.txt"; cp "$FW"/broadcom/bcm27*-rpi-*.dtb "$B/"; cp "$FW"/overlays/{overlay_map.dtb,vc4-kms-v3d*.dtbo,vc4-kms-dsi*.dtbo,disable-bt*.dtbo} "$B/overlays/"
  cp "$OUT/vmlinuz" "$B/kernel8.img"; cp "$OUT/initramfs.zst" "$B/"; echo "$OPTS blos.grow" > "$B/cmdline.txt"
  printf '%s\n' '[all]' 'arm_64bit=1' 'kernel=kernel8.img' 'os_check=0' 'initramfs initramfs.zst followkernel' 'disable_overscan=1' 'disable_splash=1' 'dtoverlay=vc4-kms-v3d' 'max_framebuffers=2' > "$B/config.txt"
  I="$OUT/blackline-os-raspberry-pi.img"; rm -f "$I" "$OUT/fat"; truncate -s 255M "$OUT/fat"; mkfs.vfat -F 32 -n BLOSPI "$OUT/fat" >/dev/null; mcopy -s -i "$OUT/fat" "$B"/* ::/
  truncate -s 256M "$I"; printf 'label: dos\nlabel-id: 0x534f4c42\nstart=2048, type=c, bootable\n' | sfdisk -q "$I"; dd if="$OUT/fat" of="$I" bs=1M seek=1 conv=notrunc status=none; rm "$OUT/fat"; xz -T0 -6 -kf "$I"
elif command -v grub-mkrescue >/dev/null && [ -d "/usr/lib/grub/$([ "$ARCH" = aarch64 ] && echo arm64-efi || echo x86_64-efi)" ]; then
  rm -rf "$OUT/iso"; mkdir -p "$OUT/iso/boot/grub" "$OUT/iso/blackline"; cp "$OUT/vmlinuz" "$OUT/initramfs.zst" "$OUT/iso/boot/"
  menu() { cat <<G
set timeout=0
set gfxmode=1920x1080,1280x800,1024x768,auto
insmod all_video
insmod gfxterm
terminal_output gfxterm
set gfxpayload=keep
menuentry "Blackline OS" { linux $1/vmlinuz $OPTS$2; initrd $1/initramfs.zst; }
G
  }
  { echo 'loadfont /boot/grub/fonts/unicode.pf2'; menu /boot ' blos.live'; } > "$OUT/iso/boot/grub/grub.cfg"
  { echo 'search --no-floppy --file --set=root /blackline/instalado'; echo 'loadfont (memdisk)/boot/grub/fonts/unicode.pf2'; menu '($root)/blackline' ''; } > "$OUT/disco.cfg"
  M="part_gpt fat search search_fs_file linux normal configfile echo gfxterm font all_video gzio memdisk tar test"; F=$([ "$ARCH" = aarch64 ] && echo arm64-efi || echo x86_64-efi)
  grub-mkstandalone -O "$F" -o "$OUT/iso/blackline/boot.efi" --install-modules="$M" --modules="part_gpt fat search_fs_file" --locales= --themes= --fonts=unicode "boot/grub/grub.cfg=$OUT/disco.cfg"
  grub-mkrescue -o "$OUT/blackline-os-$ARCH.iso" "$OUT/iso" -- -volid BLACKLINE_OS 2>/dev/null
fi
ls -lh "$OUT"/*.* "$OUT/vmlinuz" | awk '{print $5, $9}'

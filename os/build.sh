#!/usr/bin/env bash
# Arma las imágenes de Blackline OS. Uso: os/build.sh [x86_64|i686|aarch64|raspi]
# Necesita cargo, g++ (o aarch64-linux-gnu-g++), cpio, zstd y kmod; para la ISO, grub-mkrescue, xorriso y mtools; para raspi, mtools y dosfstools.
# El núcleo y el firmware son paquetes de Ubuntu 24.04 sin modificar; ver README.md.
# i686 es para PC de 32 bits: Ubuntu ya no publica ese núcleo y se usa el de Debian 12, también sin modificar. Necesita además g++-multilib y debian-archive-keyring.
set -euo pipefail
cd "$(dirname "$0")"
NAME="${1:-$(uname -m)}"; ARCH=$([ "$NAME" = raspi ] && echo aarch64 || echo "$NAME"); TARGET="$ARCH-unknown-linux-gnu"; DEB=$([ "$ARCH" = aarch64 ] && echo arm64 || echo amd64); [ "$ARCH" = i686 ] && { TARGET=i586-unknown-linux-gnu; DEB=i386; }
OUT="out/$NAME"; ROOT="$OUT/root"; KERN="${KERNEL_DEBS:-$OUT/kernel-debs}"; CARGO="${CARGO:-cargo}"
[ "${2:-}" = fuentes ] || rm -rf "$ROOT" "$OUT/kernel"; mkdir -p "$ROOT"/{dev,proc,sys,run,tmp,data,lib/drivers,lib/modulos} "$OUT/kernel" "$KERN"
if [ "$ARCH" = i686 ]; then # apt aparte, con la clave de Debian: no toca la configuración del equipo
  A="$PWD/$OUT/apt"; K=/usr/share/keyrings/debian-archive-keyring.gpg
  O=(-o APT::Architecture=i386 -o APT::Architectures::=i386 -o Dir::Etc::SourceList="$A/lista" -o Dir::Etc::SourceParts=/dev/null -o Dir::State::Lists="$A/lists" -o Dir::State::Status="$A/estado" -o Dir::Cache="$A/cache")
fi
if [ "${2:-}" = fuentes ]; then n=$(basename "$KERN"/linux-image-*.deb); n=${n#*_}; apt-get -q "${O[@]}" -o APT::Sandbox::User=root source --only-source --download-only "linux=${n%%_*}"; exit; fi
if ! ls "$KERN"/linux-image-*.deb >/dev/null 2>&1 && [ "$ARCH" = i686 ]; then
  rm -rf "$A"; mkdir -p "$A"/{lists/partial,cache/archives/partial}; touch "$A/estado"
  for x in deb deb-src; do printf "$x [signed-by=$K] %s main\n" 'http://deb.debian.org/debian bookworm' 'http://security.debian.org/debian-security bookworm-security'; done > "$A/lista"
  apt-get -q "${O[@]}" -o APT::Sandbox::User=root update; img=$(apt-cache "${O[@]}" depends linux-image-686 | awk '/Depends: linux-image-[0-9]/{print $2; exit}'); (cd "$KERN" && apt-get -q "${O[@]}" -o APT::Sandbox::User=root download "${img%%:*}")
elif ! ls "$KERN"/linux-image-*.deb >/dev/null 2>&1; then
  dep() { apt-cache depends "$1:$DEB" | awk -v p="^$2-[0-9]" '/Depends:/{n=$2; sub(/:.*/,"",n); if (n ~ p) {print n; exit}}'; }
  img=$(dep "$([ "$NAME" = raspi ] && echo linux-image-raspi || echo linux-image-virtual)" linux-image); ver=${img#linux-image-}
  (cd "$KERN" && apt-get download "$img:$DEB" "linux-modules-$ver:$DEB" $([ "$NAME" = raspi ] && echo "linux-firmware-raspi:$DEB" || echo "linux-modules-extra-$ver:$DEB"))
fi
for d in "$KERN"/*.deb; do dpkg-deb -x "$d" "$OUT/kernel"; done
VER=$(ls "$OUT/kernel/lib/modules"); cp "$OUT"/kernel/boot/vmlinuz-* "$OUT/vmlinuz"; chmod 644 "$OUT/vmlinuz"
if [ "$ARCH" = aarch64 ] && gzip -t "$OUT/vmlinuz" 2>/dev/null; then gunzip -c "$OUT/vmlinuz" > "$OUT/Image"; mv "$OUT/Image" "$OUT/vmlinuz"; fi

RUSTFLAGS="-C target-feature=+crt-static ${RUSTFLAGS:-}" "$CARGO" build --release --locked ${CARGO_FLAGS:-} --target "$TARGET" ${TARGET_DIR:+--target-dir "$TARGET_DIR"}
BIN="${TARGET_DIR:-target}/$TARGET/release"; install -m755 "$BIN/blos" "$ROOT/init"
CXX=$([ "$(uname -m)" = "$ARCH" ] && echo g++ || echo "$ARCH-linux-gnu-g++"); [ "$ARCH" = i686 ] && CXX="g++ -m32 -march=i586"
for m in modules/*/; do id=$(basename "$m"); d="$ROOT/lib/modulos/$id"; mkdir -p "$d"; install -m644 "$m/module.json" "$d/"
  if [ -f "$m/main.cpp" ]; then $CXX -std=c++17 -Os -s -static -Wall -Wextra -Werror -o "$d/$id" "$m/main.cpp"; else install -m755 "$BIN/$id" "$d/$id"; fi; done

# Controladores: se cargan los que el equipo tenga; el resto queda sin efecto. En orden, con sus dependencias.
depmod -b "$OUT/kernel" "$VER"; : > "$ROOT/lib/drivers/order"
# El núcleo de Debian trae como módulos lo que el de Ubuntu ya tiene incorporado: discos, sistemas de archivos y teclado de equipos viejos.
VIEJOS=""; [ "$ARCH" = i686 ] && VIEJOS="virtio_pci virtio_blk virtio_scsi crc32c_generic ext4 vfat nls_ascii nls_cp437 nls_utf8 sd_mod sr_mod cdrom ata_generic ata_piix pata_amd pata_via pata_sis pata_ali pata_atiixp pata_serverworks pata_hpt366 pata_jmicron pata_marvell pata_cs5520 pata_cs5530 pata_cs5535 pata_cs5536 pata_sc1200 sata_nv sata_via sata_sil sata_sil24 sata_sis sata_promise uhci-hcd ohci-hcd ehci-hcd i8042 atkbd evdev sermouse"
for d in $VIEJOS intel-lpss-pci pinctrl-{alderlake,broxton,cannonlake,geminilake,icelake,jasperlake,meteorlake,sunrisepoint,tigerlake} i2c-designware-platform i2c-designware-pci spi-pxa2xx-platform spi-pxa2xx-pci i2c-brcmstb i2c-bcm2835 \
  bcm2708_fb virtio-gpu bochs vmwgfx hyperv_drm vc4 v3d panel-raspberrypi-touchscreen rpi-panel-attiny-regulator rpi-panel-v2-regulator edt-ft5x06 goodix_ts raspberrypi-ts \
  xhci-pci-renesas xhci-pci xhci-plat-hcd ehci-pci ohci-pci dwc2 dwc3 usbhid hid-generic hid-multitouch hid-apple bcm5974 applespi hid-magicmouse hid-logitech-dj hid-logitech-hidpp hid-hyperv hyperv-keyboard i2c-hid-acpi i2c-hid-of elan_i2c psmouse virtio_input \
  vmd ahci nvme usb-storage uas mmc_block sdhci-pci sdhci-acpi sdhci-brcmstb bcm2835-mmc vmw_pvscsi hv_storvsc floppy sr_mod isofs udf ntfs3 exfat nls_iso8859-1 ftdi_sio cp210x ch341 pl2303 cdc-acm rtc-pl031 rtc-rpi; do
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
elif command -v grub-mkrescue >/dev/null && [ -d "/usr/lib/grub/$([ "$ARCH" = aarch64 ] && echo arm64-efi || echo "${ARCH/i686/i386}-efi")" ]; then
  rm -rf "$OUT/iso"; mkdir -p "$OUT/iso/boot/grub" "$OUT/iso/blackline"; cp "$OUT/vmlinuz" "$OUT/initramfs.zst" "$OUT/iso/boot/"
  MODOS=1920x1080,1280x800,1024x768,auto; [ "$ARCH" = i686 ] && MODOS=1024x768,800x600,auto
  menu() { cat <<G
set timeout=0
set gfxmode=$MODOS
insmod all_video
insmod gfxterm
terminal_output gfxterm
set gfxpayload=keep
menuentry "Blackline OS" { linux $1/vmlinuz $OPTS$2; initrd $1/initramfs.zst; }
G
  }
  { echo 'loadfont /boot/grub/fonts/unicode.pf2'; menu /boot ' blos.live'; } > "$OUT/iso/boot/grub/grub.cfg"
  { echo 'search --no-floppy --file --set=root /blackline/instalado'; echo 'loadfont (memdisk)/boot/grub/fonts/unicode.pf2'; menu '($root)/blackline' ''; } > "$OUT/disco.cfg"
  M="part_gpt fat search search_fs_file linux normal configfile echo gfxterm font all_video gzio memdisk tar test"; F=$([ "$ARCH" = aarch64 ] && echo arm64-efi || echo "${ARCH/i686/i386}-efi")
  grub-mkstandalone -O "$F" -o "$OUT/iso/blackline/boot.efi" --install-modules="$M" --modules="part_gpt fat search_fs_file" --locales= --themes= --fonts=unicode "boot/grub/grub.cfg=$OUT/disco.cfg"
  grub-mkrescue -o "$OUT/blackline-os-$ARCH.iso" "$OUT/iso" -- -volid BLACKLINE_OS 2>/dev/null
fi
ls -lh "$OUT"/*.* "$OUT/vmlinuz" | awk '{print $5, $9}'

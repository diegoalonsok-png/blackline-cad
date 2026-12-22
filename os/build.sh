#!/usr/bin/env bash
# Arma la imagen de arranque de Blackline OS. Uso: os/build.sh [x86_64|aarch64]
# Necesita: cargo, cpio, zstd, kmod y, para la ISO, grub-mkrescue + xorriso + mtools.
# El núcleo es el paquete linux-image de Ubuntu 24.04 sin modificar (GPL-2.0); ver README.md.
set -euo pipefail
cd "$(dirname "$0")"
ARCH="${1:-$(uname -m)}"; TARGET="$ARCH-unknown-linux-gnu"; DEB=$([ "$ARCH" = aarch64 ] && echo arm64 || echo amd64)
OUT="out/$ARCH"; ROOT="$OUT/root"; KERN="${KERNEL_DEBS:-$OUT/kernel-debs}"
rm -rf "$ROOT" "$OUT/kernel"; mkdir -p "$ROOT"/{dev,proc,sys,run,tmp,data,lib/drivers,lib/modulos} "$OUT/kernel" "$KERN"
if ! ls "$KERN"/linux-image-*.deb >/dev/null 2>&1; then
  pkg=$(apt-cache depends "linux-image-virtual:$DEB" | awk '/Depends: linux-image-[0-9u]/{sub(/:.*/,"",$2); print $2; exit}')
  (cd "$KERN" && apt-get download "$pkg:$DEB" "${pkg/image-unsigned/modules}:$DEB" 2>/dev/null || apt-get download "$pkg:$DEB" "${pkg/linux-image/linux-modules}:$DEB")
fi
for d in "$KERN"/*.deb; do dpkg-deb -x "$d" "$OUT/kernel"; done
VER=$(ls "$OUT/kernel/lib/modules"); cp "$OUT"/kernel/boot/vmlinuz-* "$OUT/vmlinuz"; chmod 644 "$OUT/vmlinuz"
[ "$ARCH" = aarch64 ] && gzip -t "$OUT/vmlinuz" 2>/dev/null && { mv "$OUT/vmlinuz" "$OUT/vmlinuz.gz"; gunzip "$OUT/vmlinuz.gz"; }

RUSTFLAGS="-C target-feature=+crt-static ${RUSTFLAGS:-}" cargo build --release --locked --target "$TARGET"
BIN="target/$TARGET/release"; install -m755 "$BIN/blos" "$ROOT/init"
for m in modules/*/; do id=$(basename "$m"); mkdir -p "$ROOT/lib/modulos/$id"; install -m644 "$m/module.json" "$ROOT/lib/modulos/$id/"; install -m755 "$BIN/$id" "$ROOT/lib/modulos/$id/$id"; done

# Controladores: pantalla, entrada y almacenamiento de uso general, con sus dependencias y en orden de carga.
depmod -b "$OUT/kernel" "$VER"; : > "$ROOT/lib/drivers/order"
for d in virtio-gpu bochs virtio_input hid-generic hid-multitouch usbhid xhci-pci ehci-pci ohci-pci i2c-hid-acpi i2c-hid-of psmouse ahci nvme usb-storage uas sdhci-pci sdhci-acpi vc4 v3d; do
  modprobe -d "$OUT/kernel" -S "$VER" --show-depends "$d" 2>/dev/null | awk '$1=="insmod"{print $2}' | while read -r ko; do
    n=$(basename "$ko" | sed 's/\.zst$//'); grep -qx "$n" "$ROOT/lib/drivers/order" && continue
    case "$ko" in *.zst) zstd -dqc "$ko" > "$ROOT/lib/drivers/$n";; *) cp "$ko" "$ROOT/lib/drivers/$n";; esac; echo "$n" >> "$ROOT/lib/drivers/order"; done || true
done
(cd "$ROOT" && find . -print0 | sort -z | cpio --null -o -H newc --owner=0:0 --quiet) | zstd -19 -qf -o "$OUT/initramfs.zst"
if command -v grub-mkrescue >/dev/null && ls -d /usr/lib/grub/{i386-pc,arm64-efi} 2>/dev/null | grep -q "$([ "$ARCH" = aarch64 ] && echo arm64 || echo i386)"; then
  mkdir -p "$OUT/iso/boot/grub"; cp "$OUT/vmlinuz" "$OUT/initramfs.zst" "$OUT/iso/boot/"
  cat > "$OUT/iso/boot/grub/grub.cfg" <<'G'
set timeout=0
loadfont /boot/grub/fonts/unicode.pf2
set gfxmode=1920x1080,1280x800,1024x768,auto
insmod all_video
insmod gfxterm
terminal_output gfxterm
set gfxpayload=keep
menuentry "Blackline OS" { linux /boot/vmlinuz quiet loglevel=3 vt.global_cursor_default=0; initrd /boot/initramfs.zst; }
G
  grub-mkrescue -o "$OUT/blackline-os-$ARCH.iso" "$OUT/iso" -- -volid BLACKLINE_OS 2>/dev/null
fi
ls -lh "$OUT"/*.* "$OUT/vmlinuz" | awk '{print $5, $9}'

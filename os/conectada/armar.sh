#!/usr/bin/env bash
# Arma la edición conectada de Blackline OS: el escritorio en línea sobre Debian 13, con red, Wi-Fi, Bluetooth, sonido y navegador.
# Uso: sudo os/conectada/armar.sh. Necesita mmdebstrap, squashfs-tools, grub-pc-bin, grub-efi-amd64-bin, xorriso, mtools y debian-archive-keyring.
set -euo pipefail
cd "$(dirname "$0")"; V=$(grep -m1 '^version' ../Cargo.toml | cut -d'"' -f2); O=../out/conectada; R=$O/raiz
[ -e "$O" ] && { echo "Ya existe $O: movela o borrala antes de armar de nuevo."; exit 1; }
mkdir -p "$O/iso/live" "$O/iso/boot/grub"
P=(linux-image-amd64 live-boot live-boot-initramfs-tools systemd-sysv udev dbus dbus-user-session polkitd sudo kmod
  network-manager wpasupplicant dnsmasq-base modemmanager usb-modeswitch iw rfkill wireless-regdb bluez
  pipewire pipewire-pulse pipewire-alsa wireplumber libspa-0.2-bluetooth alsa-ucm-conf
  labwc chromium python3 fonts-noto-core fonts-noto-color-emoji xwayland libgl1-mesa-dri
  parted gdisk e2fsprogs dosfstools ca-certificates curl tzdata systemd-timesyncd
  firmware-iwlwifi firmware-realtek firmware-atheros firmware-brcm80211 firmware-mediatek firmware-libertas firmware-misc-nonfree firmware-sof-signed firmware-amd-graphics firmware-intel-graphics intel-microcode amd64-microcode)
mmdebstrap --variant=minbase --architectures=amd64 --components='main non-free-firmware' --include="$(IFS=,; echo "${P[*]}")" \
  --aptopt='Apt::Install-Recommends "false"' --dpkgopt='path-exclude=/usr/share/man/*' --dpkgopt='path-exclude=/usr/share/doc/*' --dpkgopt='path-include=/usr/share/doc/*/copyright' \
  trixie "$R" 'deb http://deb.debian.org/debian trixie main non-free-firmware' 'deb http://security.debian.org/debian-security trixie-security main non-free-firmware'
cp -r raiz/. "$R/"; chmod 755 "$R"/usr/lib/blackline/*; mkdir -p "$R/usr/share/blackline"; cp -r ../app/. "$R/usr/share/blackline/"; sed -i 's#</body>#<script src="equipo.js"></script></body>#' "$R/usr/share/blackline/index.html"; grep -q equipo.js "$R/usr/share/blackline/index.html"; echo "$V" > "$R/usr/share/blackline/VERSION"
chroot "$R" sh -ec '
  useradd -m -s /bin/sh -G audio,video,input,render,netdev,bluetooth blackline; passwd -l root >/dev/null; echo blackline > /etc/hostname; echo "127.0.0.1 localhost blackline" > /etc/hosts
  systemctl enable blackline-datos blackline-equipo blackline-sesion NetworkManager bluetooth ModemManager systemd-timesyncd; systemctl disable getty@tty1 || true; systemctl set-default multi-user.target
  update-initramfs -u -k all'
cp "$R"/boot/vmlinuz-* "$O/iso/live/vmlinuz"; cp "$R"/boot/initrd.img-* "$O/iso/live/initrd"
chroot "$R" dpkg-query -W -f '${source:Package}\t${source:Version}\t${Package}\n' | sort > "$O/iso/PAQUETES.txt"
mksquashfs "$R" "$O/iso/live/filesystem.squashfs" -comp zstd -Xcompression-level 19 -noappend -quiet -wildcards -e 'boot/*' 'var/lib/apt/lists/*' 'var/cache/apt/*'
cat > "$O/iso/boot/grub/grub.cfg" <<'G'
set timeout=0
insmod all_video
insmod gfxterm
set gfxmode=1920x1080,1280x800,1024x768,auto
terminal_output gfxterm
set gfxpayload=keep
menuentry "Blackline OS" { linux /live/vmlinuz boot=live quiet loglevel=3 vt.global_cursor_default=0 systemd.show_status=false console=ttyS0 console=tty0; initrd /live/initrd; }
G
grub-mkrescue -o "$O/blackline-os-conectada-x86_64.iso" "$O/iso" -- -volid BLACKLINE_CX 2>/dev/null; ls -lh "$O"/*.iso; du -sh "$R"

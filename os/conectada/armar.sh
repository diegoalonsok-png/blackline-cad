#!/usr/bin/env bash
# Arma la edición conectada de Blackline OS: el escritorio en línea sobre Debian 13, con red, Wi-Fi, Bluetooth, sonido y navegador.
# Uso: sudo os/conectada/armar.sh. Necesita mmdebstrap, squashfs-tools, grub-pc-bin, grub-efi-amd64-bin, xorriso, mtools y debian-archive-keyring.
set -euo pipefail
cd "$(dirname "$0")"; V=$(grep -m1 '^version' ../Cargo.toml | cut -d'"' -f2); O=../out/conectada; R=$O/raiz
[ -e "$O" ] && { echo "Ya existe $O: movela o borrala antes de armar de nuevo."; exit 1; }
mkdir -p "$O/iso/live" "$O/iso/boot/grub"
P=(linux-image-amd64 live-boot live-boot-initramfs-tools systemd-sysv udev dbus dbus-user-session polkitd sudo kmod procps
  network-manager wpasupplicant dnsmasq-base modemmanager usb-modeswitch iw rfkill wireless-regdb bluez
  pipewire pipewire-pulse pipewire-alsa wireplumber libspa-0.2-bluetooth alsa-ucm-conf
  cups cups-client cups-filters cups-ipp-utils ipp-usb avahi-daemon avahi-utils libnss-mdns bluez-cups printer-driver-hpcups printer-driver-brlaser printer-driver-splix printer-driver-gutenprint printer-driver-ptouch foomatic-db-compressed-ppds sane-utils sane-airscan
  grim slurp systemd-zram-generator smartmontools exfatprogs eject xorriso iproute2 foot fonts-noto-mono bash nano less git
  upower brightnessctl thermald pciutils usbutils mesa-vulkan-drivers flatpak bubblewrap mesa-va-drivers intel-media-va-driver v4l-utils
  labwc chromium python3 fonts-noto-core fonts-noto-color-emoji xwayland libgl1-mesa-dri
  shim-signed grub-efi-amd64-signed grub-efi-amd64-bin grub-pc-bin grub2-common efibootmgr parted gdisk fdisk e2fsprogs dosfstools debian-archive-keyring ca-certificates curl tzdata systemd-timesyncd
  firmware-iwlwifi firmware-realtek firmware-atheros firmware-brcm80211 firmware-mediatek firmware-libertas firmware-misc-nonfree firmware-sof-signed firmware-amd-graphics firmware-intel-graphics intel-microcode amd64-microcode)
# Ubuntu trae la clave de Debian 12; la de Debian 13 se toma del llavero actualizado que publica el propio Debian 12, ya verificado.
A="$PWD/$O/apt"; mkdir -p "$A"/{lists/partial,cache/archives/partial,llaves}; touch "$A/estado"
echo 'deb [arch=amd64 signed-by=/usr/share/keyrings/debian-archive-keyring.gpg] http://deb.debian.org/debian bookworm main' > "$A/lista"
apt12() { apt-get -q -o Dir::Etc::SourceList="$A/lista" -o Dir::Etc::SourceParts=/dev/null -o Dir::State::Lists="$A/lists" -o Dir::State::Status="$A/estado" -o Dir::Cache="$A/cache" -o APT::Sandbox::User=root "$@"; }
apt12 update; (cd "$A/llaves" && apt12 download debian-archive-keyring && dpkg-deb -x debian-archive-keyring_*.deb .); K="$A/llaves/usr/share/keyrings/debian-archive-keyring.gpg"
mmdebstrap --variant=minbase --architectures=amd64 --components='main non-free-firmware' --include="$(IFS=,; echo "${P[*]}")" \
  --aptopt='Apt::Install-Recommends "false"' --dpkgopt='path-exclude=/usr/share/man/*' --dpkgopt='path-exclude=/usr/share/doc/*' --dpkgopt='path-include=/usr/share/doc/*/copyright' \
  trixie "$R" "deb [signed-by=$K] http://deb.debian.org/debian trixie main non-free-firmware" "deb [signed-by=$K] http://security.debian.org/debian-security trixie-security main non-free-firmware"
printf 'deb [signed-by=/usr/share/keyrings/debian-archive-keyring.gpg] http://deb.debian.org/debian trixie main non-free-firmware\ndeb [signed-by=/usr/share/keyrings/debian-archive-keyring.gpg] http://security.debian.org/debian-security trixie-security main non-free-firmware\n' > "$R/etc/apt/sources.list"
# Controlador de Broadcom para placas que el núcleo no maneja (BCM4360 y otras): se compila aparte, contra el mismo núcleo.
N=$(ls "$R/lib/modules"); W=$O/broadcom
mmdebstrap --variant=minbase --architectures=amd64 --components='main non-free non-free-firmware' --include="linux-headers-$N,broadcom-sta-dkms" trixie "$W" "deb [signed-by=$K] http://deb.debian.org/debian trixie main non-free non-free-firmware" "deb [signed-by=$K] http://security.debian.org/debian-security trixie-security main"
M=$(find "$W/lib/modules/$N/updates" -name 'wl.ko*' | head -1); [ -n "$M" ] || { cat "$W"/var/lib/dkms/broadcom-sta/*/build/make.log 2>/dev/null | tail -30; echo 'No se compiló el controlador de Broadcom'; exit 1; }
mkdir -p "$R/lib/modules/$N/updates" "$R/usr/share/doc/broadcom-sta"; cp "$M" "$R/lib/modules/$N/updates/"; cp "$W/usr/share/doc/broadcom-sta-dkms/copyright" "$R/usr/share/doc/broadcom-sta/"; echo 'blacklist wl' > "$R/etc/modprobe.d/blackline-wl.conf"; chroot "$R" depmod "$N"
cp -r raiz/. "$R/"; chmod 755 "$R"/usr/lib/blackline/* "$R"/usr/bin/codigo "$R"/usr/bin/blackline-auditar; mkdir -p "$R/usr/share/blackline"; cp -r ../app/. "$R/usr/share/blackline/"; sed -i 's#</body>#<script src="equipo.js"></script><script src="panel.js"></script></body>#' "$R/usr/share/blackline/index.html"; grep -q equipo.js "$R/usr/share/blackline/index.html"; echo "$V" > "$R/usr/share/blackline/VERSION"
# La suite que anda sin conexión: Mind y los juegos.
python3 suite.py "$R/usr/share/blackline"
# La IA del sistema: el motor se compila de su código, con variantes para cada generación de procesador, y el modelo se baja con su suma comprobada.
LC=030ebb558a5820b444a8f836ed5cdd46c9b4bd7a; L=$O/mente; C=$O/taller; mkdir -p "$L" "$R/usr/lib/blackline-mente" "$R/usr/share/doc/blackline-mente"
curl -fsSL --retry 5 -o "$L/llama.tar.gz" "https://github.com/ggml-org/llama.cpp/archive/$LC.tar.gz"
mmdebstrap --variant=minbase --architectures=amd64 --include=g++,cmake,make,git,ca-certificates trixie "$C" "deb [signed-by=$K] http://deb.debian.org/debian trixie main"
mkdir -p "$C/obra"; tar xzf "$L/llama.tar.gz" -C "$C/obra" --strip-components=1
chroot "$C" sh -ec 'cd /obra; cmake -B b -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=ON -DGGML_NATIVE=OFF -DGGML_BACKEND_DL=ON -DGGML_CPU_ALL_VARIANTS=ON -DGGML_OPENMP=OFF -DLLAMA_CURL=OFF -DLLAMA_OPENSSL=OFF -DLLAMA_BUILD_TESTS=OFF -DLLAMA_BUILD_EXAMPLES=OFF -DLLAMA_BUILD_UI=OFF -DLLAMA_USE_PREBUILT_UI=OFF -DCMAKE_INSTALL_RPATH="\$ORIGIN" -DCMAKE_BUILD_WITH_INSTALL_RPATH=ON >/dev/null; cmake --build b --target llama-server -j "$(nproc)"; cmake --build b --target help | grep -o "ggml-cpu-[a-z0-9_]*" | sort -u | xargs -r cmake --build b -j "$(nproc)" --target; strip b/bin/llama-server b/bin/*.so*'
cp -a "$C"/obra/b/bin/llama-server "$C"/obra/b/bin/*.so* "$R/usr/lib/blackline-mente/"; cp "$C/obra/LICENSE" "$R/usr/share/doc/blackline-mente/llama.cpp"; ls -lh "$R/usr/lib/blackline-mente"
curl -fsSL --retry 5 -o "$O/iso/live/mente.gguf" "https://huggingface.co/unsloth/Qwen3.5-2B-GGUF/resolve/b83da395aa5d550d6749c007cbdccd7997ff17ea/Qwen3.5-2B-IQ4_XS.gguf"
echo "3639f34b5ca22aa1c51f3616566eae8c355111554f6924ad97ee2652ed11c1cd  $O/iso/live/mente.gguf" | sha256sum -c -
printf 'Modelo: Qwen3.5-2B, Alibaba Cloud, licencia Apache 2.0. https://huggingface.co/Qwen/Qwen3.5-2B\nConversión a GGUF: Unsloth. https://huggingface.co/unsloth/Qwen3.5-2B-GGUF\nMotor: llama.cpp %s, licencia MIT. https://github.com/ggml-org/llama.cpp\n' "$LC" > "$R/usr/share/doc/blackline-mente/LEEME"; cp /usr/share/common-licenses/Apache-2.0 "$R/usr/share/doc/blackline-mente/" ; rm -rf "$C"
chroot "$R" sh -ec '
  groupadd -rf scanner; groupadd -rf lp; useradd -m -s /bin/sh -G audio,video,input,render,netdev,bluetooth,lp,scanner blackline; passwd -l root >/dev/null; echo blackline > /etc/hostname; echo "127.0.0.1 localhost blackline" > /etc/hosts
  systemctl enable blackline-firmware blackline-cuidado blackline-placas blackline-datos blackline-equipo blackline-sesion cups avahi-daemon NetworkManager bluetooth ModemManager systemd-timesyncd; systemctl disable getty@tty1 || true; systemctl set-default multi-user.target
  sed -i "s/^Browsing .*/Browsing No/; s/^WebInterface .*/WebInterface No/" /etc/cups/cupsd.conf; sed -i "s/^v4l$/#v4l/; s/^escl$/#escl/; s/^net$/#net/" /etc/sane.d/dll.conf
  systemctl disable smartmontools 2>/dev/null || true; ls /usr/sbin/cups-browsed 2>/dev/null && exit 1
  printf "[zram0]\nzram-size = min(ram, 8192)\ncompression-algorithm = zstd\nswap-priority = 100\n" > /etc/systemd/zram-generator.conf; printf "vm.swappiness=150\nvm.page-cluster=0\n" > /etc/sysctl.d/60-blackline.conf
  update-initramfs -u -k all'
mkdir -p "$R/usr/lib/blackline-efi"; grub-mkimage -O i386-efi -p /EFI/debian -o "$R/usr/lib/blackline-efi/BOOTIA32.EFI" part_gpt part_msdos fat iso9660 search search_label search_fs_uuid normal configfile linux all_video gfxterm echo test
cp "$R"/boot/vmlinuz-* "$O/iso/live/vmlinuz"; cp "$R"/boot/initrd.img-* "$O/iso/live/initrd"
chroot "$R" dpkg-query -W -f '${source:Package}\t${source:Version}\t${Package}\n' | sort > "$O/iso/PAQUETES.txt"
mksquashfs "$R" "$O/iso/live/filesystem.squashfs" -comp zstd -Xcompression-level 19 -noappend -quiet -wildcards -e 'boot/*' 'var/lib/apt/lists/*' 'var/cache/apt/*'
(cd "$O/iso/live" && sha256sum filesystem.squashfs mente.gguf > SUMA)
cat > "$O/iso/boot/grub/grub.cfg" <<'G'
set timeout=0
insmod all_video
insmod gfxterm
set gfxmode=1920x1080,1280x800,1024x768,auto
terminal_output gfxterm
set gfxpayload=keep
menuentry "Blackline OS" { linux /live/vmlinuz boot=live quiet loglevel=3 vt.global_cursor_default=0 systemd.show_status=false; initrd /live/initrd; }
G
# Arranque UEFI con la cadena firmada de Debian (Arranque Seguro activado) y, para equipos con UEFI de 32 bits, el cargador que se armó arriba.
E=$O/efi.img; truncate -s 16M "$E"; mkfs.vfat -F 16 -n BLACKLINEFI "$E" >/dev/null; mmd -i "$E" ::EFI ::EFI/BOOT ::EFI/debian
mcopy -i "$E" "$R/usr/lib/shim/shimx64.efi.signed" ::EFI/BOOT/BOOTX64.EFI; mcopy -i "$E" "$R/usr/lib/shim/mmx64.efi.signed" ::EFI/BOOT/mmx64.efi; mcopy -i "$E" "$R/usr/lib/grub/x86_64-efi-signed/grubx64.efi.signed" ::EFI/BOOT/grubx64.efi; mcopy -i "$E" "$R/usr/lib/blackline-efi/BOOTIA32.EFI" ::EFI/BOOT/BOOTIA32.EFI
printf 'search --no-floppy --set=root --label BLACKLINE_CX\nset prefix=($root)/boot/grub\nconfigfile /boot/grub/grub.cfg\n' > "$O/efi.cfg"; mcopy -i "$E" "$O/efi.cfg" ::EFI/debian/grub.cfg
cp -r /usr/lib/grub/i386-pc "$O/iso/boot/grub/"; grub-mkimage -O i386-pc-eltorito -p /boot/grub -o "$O/iso/boot/grub/eltorito.img" biosdisk iso9660 part_gpt part_msdos search search_label normal configfile
xorriso -as mkisofs -quiet -R -J -joliet-long -V BLACKLINE_CX -o "$O/blackline-os-conectada-x86_64.iso" --grub2-mbr /usr/lib/grub/i386-pc/boot_hybrid.img -partition_offset 16 --mbr-force-bootable -append_partition 2 28732ac11ff8d211ba4b00a0c93ec93b "$E" -appended_part_as_gpt -iso_mbr_part_type a2a0d0ebe5b9334487c068b6b72699c7 \
  -c /boot/boot.cat -b /boot/grub/eltorito.img -no-emul-boot -boot-load-size 4 -boot-info-table --grub2-boot-info -eltorito-alt-boot -e '--interval:appended_partition_2:::' -no-emul-boot "$O/iso"
ls -lh "$O"/*.iso; du -sh "$R"; [ "$(stat -c %s "$O/blackline-os-conectada-x86_64.iso")" -lt 2147483648 ] || { echo "La imagen pasa los 2 GB que admite la descarga"; exit 1; }

#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-or-later
# Copyright (C) 2026 Pooya Parsa <pooya@pi0.io>
# The Win32-focused distro image: vendor/build/distro/win32.erofs and win32.ext4.
# Built from debian:trixie-slim arm64 with Win32/Wine prerequisites (Wayland/wlandr,
# xwayland-satellite, Xwayland, Vulkan/OpenGL/ALSA libs, fonts, PE binfmt_misc,
# kw-wine, and winrun). Linux dev/container bloat (Docker, Alpine, shims) is omitted.
set -euo pipefail

. "$(dirname "$0")/../../lib/env.sh"   # root, build, guest, dl, base_bundle, fetch_verified
. "$guest/lib/stage.sh"                # distro_unpack, install_tree, install_common
. "$guest/lib/image.sh"                # distro_images, distro_out
. "$guest/distro/win32/pins.sh"        # DEBIAN_*, WLANDR_*, XWS_*
umask 022
here="$guest/distro/win32"

distro_unpack win32 DEBIAN   # $stage, $DEBIAN_TARBALL

sed -i '/^Name: debconf\/frontend$/,/^$/ s/^Value: .*/Value: Noninteractive/' "$stage/var/cache/debconf/config.dat"
grep -q '^Value: Noninteractive$' "$stage/var/cache/debconf/config.dat" ||
	{ echo "win32: could not set debconf/frontend" >&2; exit 1; }

python3 -I - "$stage/etc/apt/apt.conf.d/docker-clean" <<'EOF'
import sys
f = sys.argv[1]
bins = " /var/cache/apt/*.bin"
hooks = [f'{k} {{ "rm -f /var/cache/apt/archives/*.deb /var/cache/apt/archives/partial/*.deb{bins} || true"; }};'
         for k in ("DPkg::Post-Invoke", "APT::Update::Post-Invoke")]
off = ['Dir::Cache::pkgcache "";', 'Dir::Cache::srcpkgcache "";']
lines = open(f).read().split("\n")
for l in hooks + off:
    if lines.count(l) != 1:
        sys.exit(f"win32: {f}: expected the line {l!r} once (upstream changed it?)")
out = []
for l in lines:
    if l in hooks:
        out.append(l.replace(bins, ""))
    elif l == off[1]:
        out.append("# unkernel: the source cache stays on and")
        out.append("# the image comes with it.")
    else:
        out.append(l)
text = "\n".join(out)
if ".bin" in text or "srcpkgcache" in text or text.count("Dir::Cache") != 1:
    sys.exit(f"win32: {f}: the edit went wrong")
open(f, "w").write(text)
EOF

grep -qxF "# http://snapshot.debian.org/archive/debian/$DEBIAN_LISTS_SNAPSHOT" "$stage/etc/apt/sources.list.d/debian.sources" &&
	grep -qxF "# http://snapshot.debian.org/archive/debian-security/$DEBIAN_LISTS_SNAPSHOT" "$stage/etc/apt/sources.list.d/debian.sources" ||
	{ echo "win32: debian.sources does not name the snapshot $DEBIAN_LISTS_SNAPSHOT (DEBIAN_LISTS_SNAPSHOT in pins.sh)" >&2; exit 1; }
lz4=$("$here/tools/apt-lz4.sh")
lists="$stage/var/lib/apt/lists"
keyring="$stage/usr/share/keyrings/debian-archive-keyring.pgp"
command -v gpgv >/dev/null || echo "win32: no gpgv on this host: the InRelease files are checked by their pinned SHA-256 only" >&2
while read -r archive suite path sum mtime; do
	[ -n "$archive" ] || continue
	file="$dl/debian-lists/$DEBIAN_LISTS_SNAPSHOT/$archive/$suite/$path"
	fetch_verified "https://snapshot.debian.org/archive/$archive/$DEBIAN_LISTS_SNAPSHOT/dists/$suite/$path" "$file" "$sum"
	name="deb.debian.org_${archive}_dists_${suite}_${path//\//_}"
	case $path in
	InRelease)
		if command -v gpgv >/dev/null; then
			gpgv --keyring "$keyring" "$file" 2>/dev/null ||
				{ echo "win32: $file: no good signature by $keyring" >&2; exit 1; }
		fi
		cp "$file" "$lists/$name"
		release="$lists/$name"
		;;
	*.xz)
		read -r want size < <(awk -v p="${path%.xz}" '/^[^ ]/ { s = ($1 == "SHA256:") } s && $3 == p { print $1, $2 }' "$release")
		xz -dc "$file" > "$file.plain"
		[ "$(sha256sum < "$file.plain" | cut -d' ' -f1)" = "${want:-}" ] && [ "$(stat -c %s "$file.plain")" = "${size:-}" ] ||
			{ echo "win32: $file does not match ${path%.xz} in $release" >&2; exit 1; }
		name="${name%.xz}.lz4"
		"$lz4" < "$file.plain" > "$lists/$name"
		rm -f "$file.plain"
		;;
	*) echo "win32: DEBIAN_LISTS: $path: InRelease or *.xz only" >&2; exit 1 ;;
	esac
	touch -d "@$mtime" "$lists/$name"
done <<< "$DEBIAN_LISTS"

contents=()
while read -r path sum; do
	[ -n "$path" ] || continue
	file="$dl/debian-lists/$DEBIAN_LISTS_SNAPSHOT/debian/trixie/$path"
	fetch_verified "https://snapshot.debian.org/archive/debian/$DEBIAN_LISTS_SNAPSHOT/dists/trixie/$path" "$file" "$sum"
	contents+=("$file")
done <<< "$DEBIAN_CONTENTS"
python3 -I "$here/tools/commands.py" \
	<(xz -dc "$dl/debian-lists/$DEBIAN_LISTS_SNAPSHOT/debian/trixie/main/binary-arm64/Packages.xz") \
	"${contents[@]}" > "$stage/usr/lib/kw-commands"

echo unkernel-win32 > "$stage/etc/hostname"
printf '127.0.0.1\tlocalhost\n127.0.1.1\tunkernel-win32\n::1\tlocalhost ip6-localhost ip6-loopback\n' > "$stage/etc/hosts"

[ -L "$stage/sbin" ] && [ ! -e "$stage/usr/sbin/init" ] && [ ! -L "$stage/usr/sbin/init" ] ||
	{ echo "win32: expected /sbin -> usr/sbin and no /usr/sbin/init" >&2; exit 1; }
install_tree "$here/rootfs" "$stage"
chmod 755 "$stage/usr/local/libexec/kw-wine" "$stage/usr/local/libexec/kw-binfmt" "$stage/usr/local/bin/winrun" "$stage/usr/local/sbin/kw-init"
chmod 440 "$stage/etc/sudoers.d/kw-user"
install_common "$stage"

mkdir -p "$stage/usr/lib/kw"
if [ -n "${KW_WLANDR:-}" ]; then
	[ "${KW_RELEASE:-}" != 1 ] || { echo "KW_WLANDR is for development: a release carries the pinned relay (pins.sh)" >&2; exit 1; }
	[ -f "$KW_WLANDR" ] || { echo "KW_WLANDR=$KW_WLANDR: no such file" >&2; exit 1; }
	cp "$KW_WLANDR" "$stage/usr/lib/kw/wlandr"
else
	fetch_verified "$WLANDR_URL" "$dl/$WLANDR_TARBALL" "$WLANDR_SHA256"
	tar -xzf "$dl/$WLANDR_TARBALL" -O wlandr > "$stage/usr/lib/kw/wlandr"
fi
chmod 755 "$stage/usr/lib/kw/wlandr"

fetch_verified "$XWS_URL" "$dl/$XWS_RPM" "$XWS_SHA256"
python3 -I "$here/tools/rpmfile.py" "$dl/$XWS_RPM" ./usr/bin/xwayland-satellite > "$stage/usr/lib/kw/xwayland-satellite"
chmod 755 "$stage/usr/lib/kw/xwayland-satellite"

# Focused package set for running Win32 console, GUI, OpenGL (WineD3D), Vulkan (DXVK/vkd3d), and audio programs.
WIN32_PACKAGES="curl wget ca-certificates unzip procps less xz-utils zstd iproute2 sudo libatomic1 sysv-rc dbus-daemon libxcb-cursor0 libfontconfig1 fonts-dejavu libasound2t64 libvulkan1 libgl1 libegl1 xwayland"
mktree_opts=(--keep-mtime var/lib/apt/lists)
kernel="$base_bundle"
gen=win32-aptgen
genimage() { (KW_DISTRO_FORMATS=erofs KW_EROFS_COMPRESS=none KW_DISTRO_HINT=0 distro_images "$gen" "$stage" "$DEBIAN_TARBALL" "win32-$DEBIAN_VERSION" "${mktree_opts[@]}") >/dev/null; }
if [ ! -f "$kernel" ] || ! command -v node >/dev/null; then
	echo "win32: WARNING: no $kernel (kernel/build.sh base) or no node: the image has no apt cache and not $WIN32_PACKAGES" >&2
else
	script='set -e' gets=()
	if [ "${KW_DEBIAN_APT_CACHE:-1}" = 0 ]; then
		echo "win32: KW_DEBIAN_APT_CACHE=0: no apt cache in the image" >&2
	else
		script+='; apt-cache gencaches; [ ! -e /var/cache/apt/pkgcache.bin ]'
		gets+=(--get /var/cache/apt/srcpkgcache.bin="$distro_out/$gen.srcpkgcache.bin")
	fi
	script+="; apt-get install -qq --print-uris --no-install-recommends $WIN32_PACKAGES > /tmp/kw-uris"
	genimage
	node "$guest/tools/vm-run.ts" "$kernel" "$distro_out/$gen.erofs" --timeout 300 \
		"${gets[@]}" --get /tmp/kw-uris="$distro_out/$gen.uris" "$script" ||
		{ echo "win32: apt-cache gencaches or apt-get --print-uris in the image failed" >&2; exit 1; }
	if [ "${KW_DEBIAN_APT_CACHE:-1}" != 0 ]; then
		mv "$distro_out/$gen.srcpkgcache.bin" "$stage/var/cache/apt/srcpkgcache.bin"
		chmod 644 "$stage/var/cache/apt/srcpkgcache.bin"
	fi

	sums="$distro_out/$gen.sums"
	while read -r archive suite path sum mtime; do
		case $path in *Packages.xz) ;; *) continue ;; esac
		xz -dc "$dl/debian-lists/$DEBIAN_LISTS_SNAPSHOT/$archive/$suite/$path" |
			awk -v a="$archive" '/^Filename: / { f = $2 } /^SHA256: / { s = $2 } /^$/ { if (f != "") print a, f, s; f = "" }'
	done <<< "$DEBIAN_LISTS" > "$sums"
	archives="$stage/kw-debs"
	mkdir "$archives"
	n=0
	while read -r url name _; do
		url=${url//\'/}
		rest=${url#http://deb.debian.org/}
		archive=${rest%%/*}
		path=${rest#*/}
		path=${path//%/\\x}; printf -v path '%b' "$path"
		sum=$(awk -v a="$archive" -v p="$path" '$1 == a && $2 == p { print $3; exit }' "$sums")
		[ -n "$sum" ] || { echo "win32: $url is in none of the baked package lists" >&2; exit 1; }
		file="$dl/debian-pool/$archive/$path"
		fetch_verified "https://snapshot.debian.org/archive/$archive/$DEBIAN_LISTS_SNAPSHOT/$path" "$file" "$sum"
		cp "$file" "$archives/$name"
		n=$((n + 1))
	done < "$distro_out/$gen.uris"
	echo "win32: installing $WIN32_PACKAGES ($n packages) in the image" >&2
	genimage
	u=/run/kw-lower/kw/tmp/upper
	node "$guest/tools/vm-run.ts" "$kernel" "$distro_out/$gen.erofs" --timeout 900 \
		--get /tmp/kw-pkgs.tar="$distro_out/$gen.pkgs.tar" --get /tmp/kw-gone="$distro_out/$gen.gone" "
		set -e
		[ -d $u ]
		touch /tmp/kw-stamp
		apt-get install -y -q --no-download --no-install-recommends -o Dir::Cache::Archives=/kw-debs/ \
			$WIN32_PACKAGES > /tmp/kw-log 2>&1 ||
			{ cat /tmp/kw-log; exit 1; }
		[ \"\$(dpkg-query -W -f '\${db:Status-Abbrev}\n' $WIN32_PACKAGES | sort -u)\" = 'ii ' ]
		update-rc.d sudo disable >> /tmp/kw-log 2>&1 || { cat /tmp/kw-log; exit 1; }
		cd $u
		find . -mindepth 1 -cnewer /tmp/kw-stamp -type c | sort > /tmp/kw-gone
		find . -mindepth 1 -cnewer /tmp/kw-stamp ! -type c ! -path './var/log/*' \\
			! -path ./var/cache/ldconfig/aux-cache ! -path ./var/lib/dbus/machine-id ! -path './var/cache/apt/*' ! -path './kw-debs*' | sort > /tmp/kw-list
		tar -cf /tmp/kw-pkgs.tar --no-recursion --numeric-owner -T /tmp/kw-list" ||
		{ echo "win32: installing $WIN32_PACKAGES in the image failed" >&2; exit 1; }
	rm -rf "$archives"
	while read -r p; do rm -rf "${stage:?}/${p#./}"; done < "$distro_out/$gen.gone"
	tar -xpf "$distro_out/$gen.pkgs.tar" -C "$stage" --no-same-owner
	rm -f "$distro_out/$gen".{erofs,tar,id,uris,sums,pkgs.tar,gone}
fi

policy="$stage/usr/sbin/policy-rc.d"
[ ! -e "$policy" ] || { grep -qx 'exit 101' "$policy" && rm "$policy"; } ||
	{ echo "win32: $policy is not docker's exit 101 (upstream changed it?)" >&2; exit 1; }

grep -q '^input:' "$stage/etc/group" || {
	! awk -F: '$3 == 101 { f = 1 } END { exit !f }' "$stage/etc/group" ||
		{ echo "win32: gid 101 is taken: pick another for the input group" >&2; exit 1; }
	echo "input:x:101:" >> "$stage/etc/group"
	echo "input:!::" >> "$stage/etc/gshadow"
}
python3 -I - "$stage/etc/skel/.bashrc" <<'EOF'
import sys
f = sys.argv[1]
lines = open(f).read().split("\n")
ps1 = ["    PS1='${debian_chroot:+($debian_chroot)}\\[\\033[01;32m\\]\\u@\\h\\[\\033[00m\\]:\\[\\033[01;34m\\]\\w\\[\\033[00m\\]\\$ '",
       "    PS1='${debian_chroot:+($debian_chroot)}\\u@\\h:\\w\\$ '"]
for l in ps1:
    if lines.count(l) != 1:
        sys.exit(f"win32: {f}: expected the line {l!r} once (upstream changed it?)")
lines = ["    :  # unkernel: the prompt is /etc/profile.d/kw-prompt.sh's" if l in ps1 else l for l in lines]
open(f, "w").write("\n".join(lines))
EOF
printf '\n%s\n%s\n' '# unkernel: the kw profile files in interactive shells that are not login shells too' \
	'[ -r /usr/lib/kw/shrc ] && . /usr/lib/kw/shrc' >> "$stage/etc/bash.bashrc"
if [ -x "$stage/usr/bin/sudo" ]; then
	install_user "$stage" /bin/bash sudo audio video input users
	install_readme "$stage" win32 NAME="Win32 (Wine + box64)" USERLAND="Wine/WoW64, box64, glibc, bash" PKG="apt install" \
		MIRROR="Debian's" AUTO=KW_AUTO_APT DISTRO=win32 REPO=https://github.com/SamG-Coder/unkernel
fi

awk 'NR == FNR { have[$0]; next } !($1 in have)' \
	<(find "$stage/usr/bin" "$stage/usr/sbin" "$stage/usr/local/bin" "$stage/usr/local/sbin" -maxdepth 1 ! -type d -printf '%f\n') \
	"$stage/usr/lib/kw-commands" > "$stage/usr/lib/kw-commands.new"
mv "$stage/usr/lib/kw-commands.new" "$stage/usr/lib/kw-commands"

KW_WARM_SCRIPT='apt-cache show bash >/dev/null; apt-cache policy >/dev/null; dpkg -l >/dev/null'
KW_WARM_EXCLUDE='var/lib/apt/lists/* var/cache/apt/*.bin'
KW_WARM_FILES='usr/lib/apt/methods/http usr/bin/dpkg-deb usr/bin/dpkg-split'
distro_images win32 "$stage" "$DEBIAN_TARBALL" "win32-$DEBIAN_VERSION" "${mktree_opts[@]}" "${user_owner[@]}"
if [ -f "$stage/var/cache/apt/srcpkgcache.bin" ]; then
	for fmt in $KW_DISTRO_FORMATS; do
		node "$guest/tools/vm-run.ts" "$kernel" "$distro_out/win32.$fmt" --timeout 120 \
			'apt-cache policy bash >/dev/null && c=/var/cache/apt/srcpkgcache.bin &&
			[ "$(stat -c %Y $c)" = "$(stat -c %Y /etc/apt/sources.list.d/debian.sources)" ]' ||
			{ echo "win32: apt in win32.$fmt does not take its srcpkgcache.bin" >&2; exit 1; }
	done
fi

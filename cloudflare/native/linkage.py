"""Check replacement Android classes against all DEX files and API 35 stubs."""
import hashlib
from pathlib import Path
import re
import struct
import sys
import zipfile
import zlib
from functools import lru_cache

# DEX metadata recognized by ART, not API classes in the public SDK.
METADATA = {"Ldalvik/annotation/"+name+";" for name in (
    "EnclosingClass","EnclosingMethod","InnerClass","MemberClasses","Signature","Throws")}
OWN = ("Lcom/familyarcade/", "Lapp/familyarcade/")


def check(condition, details):
    if not condition:
        raise ValueError(details)


def dex(data):
    def u32(pos): return struct.unpack_from("<I", data, pos)[0]
    def u16(pos): return struct.unpack_from("<H", data, pos)[0]
    def leb(pos):
        result = 0
        for shift in range(0, 35, 7):
            part = data[pos]
            pos += 1
            result |= (part & 127) << shift
            if not part & 128:
                return result, pos
        raise ValueError("bad unsigned LEB128")

    check(data.startswith(b"dex\n") and len(data) == u32(32), "DEX length")
    check(hashlib.sha1(data[32:]).digest() == data[12:32], "DEX signature")
    check(zlib.adler32(data[12:]) == u32(8), "DEX checksum")

    @lru_cache(None)
    def string(index):
        _, start = leb(u32(u32(60) + 4 * index))
        return data[start:data.index(b"\0", start)].decode("utf8", "surrogatepass")

    types = [string(u32(u32(68) + i*4)) for i in range(u32(64))]
    def type_list(pos):
        return [types[u16(pos+4+2*i)] for i in range(u32(pos))] if pos else []

    signatures = []
    for i in range(u32(72)):
        base = u32(76) + 12*i
        signatures.append("(" + "".join(type_list(u32(base+8))) + ")" + types[u32(base+4)])
    fields, methods = [], []
    for table, offset, desc in [(fields, 80, types), (methods, 88, signatures)]:
        for i in range(u32(offset)):
            base = u32(offset+4) + i*8
            table.append((types[u16(base)], string(u32(base+4)), desc[u16(base+2)]))

    classes = {}
    for i in range(u32(96)):
        base = u32(100) + 32*i
        name = types[u32(base)]
        super_index = u32(base+8)
        bases = [] if super_index == 0xffffffff else [types[super_index]]
        bases.extend(type_list(u32(base+12)))
        members = set()
        check(name not in classes, name)
        classes[name] = (bases, members)
        pos = u32(base+24)
        if not pos:
            continue
        counts = []
        for _ in range(4):
            n, pos = leb(pos)
            counts.append(n)
        for category, n in enumerate(counts):
            index = 0
            for _ in range(n):
                delta, pos = leb(pos)
                index += delta
                flags, pos = leb(pos)
                table = fields if category < 2 else methods
                if category >= 2:
                    _, pos = leb(pos)
                owner, member, desc = table[index]
                check(owner == name, (name, owner))
                members.add((member, desc))
    return classes, types, fields, methods


def boot_class(data):
    """JVM declarations including inheritance, exact field and method descriptors."""
    def u16(pos): return struct.unpack_from(">H", data, pos)[0]
    def u32(pos): return struct.unpack_from(">I", data, pos)[0]
    pool = {}
    index, pos = 1, 10
    while index < u16(8):
        tag = data[pos]
        pos += 1
        if tag == 1:
            size = u16(pos)
            pos += 2
            pool[index] = data[pos:pos + size].decode("utf8", "replace")
            pos += size
        elif tag in (5, 6):
            pos += 8
            index += 1
        elif tag in (7, 8, 16, 19, 20):
            pool[index] = u16(pos)
            pos += 2
        elif tag == 15:
            pos += 3
        elif tag in (3, 4, 9, 10, 11, 12, 17, 18):
            pos += 4
        else:
            raise ValueError(("constant pool", tag))
        index += 1
    parents = [u16(pos+4)]
    n = u16(pos+6)
    pos += 8
    parents.extend(u16(pos + j*2) for j in range(n))
    pos += 2*n
    members = set()
    for _ in range(2):
        n = u16(pos)
        pos += 2
        for _ in range(n):
            members.add((pool[u16(pos+2)], pool[u16(pos+4)]))
            attr_count = u16(pos+6)
            pos += 8
            for _ in range(attr_count):
                pos += 6 + u32(pos+2)
    return ["L"+pool[pool[p]]+";" for p in parents if p], members


def verify(apk, android):
    classes = {}
    references = {}
    with zipfile.ZipFile(apk) as bundle:
        for name in bundle.namelist():
            if not re.fullmatch(r"classes[0-9]*\.dex", name):
                continue
            declared, types, fields, methods = dex(bundle.read(name))
            check(not classes.keys() & declared.keys(), "duplicate DEX class in "+name)
            classes.update(declared)
            references[name] = types, fields, methods

    with zipfile.ZipFile(android) as sdk:
        @lru_cache(None)
        def declarations(owner):
            # Android delegates to boot classes first. AndroidX includes
            # synthetic stubs for gated API levels such as ServiceWorkerClient.
            try:
                return boot_class(sdk.read(owner[1:-1]+".class"))
            except KeyError:
                return classes.get(owner)

        def resolves(owner, member, desc, seen):
            if owner in seen:
                return False
            seen.add(owner)
            declaration = declarations(owner)
            if declaration is None:
                return False
            parents, members = declaration
            if (member, desc) in members:
                return True
            if member in ("<init>", "<clinit>"):
                return False
            return any(resolves(p, member, desc, seen) for p in parents)

        missing = set()
        checked = [0, 0]
        for name, (types, fields, methods) in references.items():
            for descriptor in types:
                cls = descriptor.lstrip("[")
                if cls.startswith("L") and (name == "classes3.dex" or cls.startswith(OWN)):
                    if cls not in METADATA and not declarations(cls):
                        missing.add((cls, "class", name))
            for index, table in enumerate((fields, methods)):
                for owner, member, desc in table:
                    if name != "classes3.dex" and not owner.startswith(OWN):
                        continue
                    if owner.startswith("[") and member == "clone":
                        continue
                    checked[index] += 1
                    if not resolves(owner, member, desc, set()):
                        missing.add((owner, member, desc))
        check(not missing, sorted(missing))
        print(Path(apk).name, len(classes), "classes,", checked[0], "field and",
              checked[1], "method references verified")



def verify_preserved(preview, release, kind):
    """Compare the full retained class surface, even unreferenced fields."""
    prefixes = ("Lapp/familyarcade/bridge/", "Lcom/familyarcade/platform/"
                if kind == "phone" else "Lapp/familyarcade/tv/")
    def inventory(path):
        declared = {}
        with zipfile.ZipFile(path) as apk:
            for filename in apk.namelist():
                if re.fullmatch(r"classes[0-9]*\.dex", filename):
                    declared.update(dex(apk.read(filename))[0])
        return declared
    before, after = inventory(preview), inventory(release)
    retained = {name:value for name,value in before.items() if not name.startswith(prefixes)}
    changed = [name for name,value in retained.items() if after.get(name) != value]
    check(not changed, ("Preserved class incompatibility", changed))
    removed = {name for name in before.keys()-after.keys() if "$" not in name and "-IA" not in name}
    expected = {"Lcom/familyarcade/platform/ApkRelease;", "Lcom/familyarcade/platform/ApkUpdateProvider;"}
    check(removed == (expected if kind=="phone" else set()), ("Unexpected class removal", removed))
    print(kind, len(retained), "preserved class declarations match the original preview")


if __name__ == "__main__":
    for input_apk in sys.argv[2:]:
        verify(input_apk, sys.argv[1])

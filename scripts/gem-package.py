"""Package the code-generation Gem materials without teacher data in Knowledge."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import sys

kit = Path("docs/gem-kit")
knowledge = sorted(Path("docs/gem-knowledge").glob("*.md"))
cases = sorted((kit / "cases").glob("*.txt"))
assert len(knowledge) == 8 and len(cases) == 10
target = Path(sys.argv[1])
with ZipFile(target, "w", ZIP_DEFLATED) as archive:
    archive.write(kit / "README.md", "00-START.txt")
    archive.write(kit / "Instructions.txt", "Instructions.txt")
    for i, f in enumerate(knowledge, 1):
        assert f.name.startswith(f"{i:02d}_")
        archive.write(f, "Knowledge/" + f.stem + ".txt")
    for f in cases:
        archive.write(f, "cases/" + f.name)
with ZipFile(target) as archive:
    assert archive.testzip() is None
    assert len(archive.namelist()) == 20
    for path in archive.namelist():
        assert archive.read(path).decode("utf-8").strip()
print(target)

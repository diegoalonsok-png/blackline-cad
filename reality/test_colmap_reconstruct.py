"""Run: python3 -m unittest discover -s reality -p 'test_colmap_reconstruct.py'."""
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from colmap_reconstruct import alignment_report

class AlignmentTests(unittest.TestCase):
    def test_disconnected_models_are_not_merged(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            for name in ("0", "1"):
                model = root / "sparse" / name
                model.mkdir(parents=True)
                (model / "points3D.bin").write_bytes(b"fixture")

            def fake_run(command, **kwargs):
                if command[1] == "model_analyzer":
                    return subprocess.CompletedProcess(command, 0,
                        "Registered images: 4\nPoints: 100\nMean reprojection error: 0.75px\n")
                output = Path(command[command.index("--output_path") + 1])
                output.write_bytes(b"ply\n")
                return subprocess.CompletedProcess(command, 0, b"")

            with patch("colmap_reconstruct.subprocess.run", side_effect=fake_run):
                records = alignment_report("colmap", root, 10)
            self.assertEqual(len(records), 2)
            self.assertEqual(records[0]["registration_fraction"], 0.4)
            self.assertEqual(records[0]["mean_reprojection_error_px"], 0.75)
            self.assertEqual(records[0]["points"], 100)
            self.assertNotEqual(records[0]["preview"], records[1]["preview"])

    def test_no_reconstruction(self):
        with tempfile.TemporaryDirectory() as directory:
            self.assertEqual(alignment_report("colmap", Path(directory), 3), [])

    def test_failed_analyzer_does_not_create_preview(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            model = root / "sparse" / "0"
            model.mkdir(parents=True)
            (model / "points3D.bin").touch()
            with patch("colmap_reconstruct.subprocess.run",
                       return_value=subprocess.CompletedProcess([], 1, "error")) as run:
                records = alignment_report("colmap", root, 3)
            self.assertEqual(records, [{"model": "0", "analyzer_returncode": 1}])
            self.assertEqual(run.call_count, 1)

if __name__ == "__main__":
    unittest.main()

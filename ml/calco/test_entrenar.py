"""Run from ml/calco: python -m unittest test_entrenar.py (PyTorch required)."""
import os
import tempfile
import unittest
from pathlib import Path
from entrenar import dividir

class DatasetSplitTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        (self.root / "imagenes").mkdir()
        (self.root / "mascaras").mkdir()

    def add(self, name, mask=True):
        (self.root / "imagenes" / (name + ".jpg")).touch()
        if mask:
            (self.root / "mascaras" / (name + ".png")).touch()

    def test_small_dataset(self):
        self.add("a")
        with self.assertRaises(ValueError):
            dividir(self.root)
        self.add("b")
        train, valid = dividir(self.root)
        self.assertEqual(len(train), 1)
        self.assertEqual(len(valid), 1)
        self.assertFalse(set(train) & set(valid))

    def test_missing_mask(self):
        self.add("a")
        self.add("b", mask=False)
        with self.assertRaisesRegex(ValueError, "máscaras"):
            dividir(self.root)

    def test_reproducible_split(self):
        for i in range(20):
            self.add(str(i))
        self.assertEqual(dividir(self.root, semilla=17), dividir(self.root, semilla=17))
        train, valid = dividir(self.root, semilla=17)
        self.assertEqual(len(set(train + valid)), 20)
        self.assertFalse(set(train) & set(valid))


class HoldoutMetricsTests(unittest.TestCase):
    def test_absent_classes_are_not_confused_with_zero_recall(self):
        import torch
        from evaluar_holdout import metrics
        cm = torch.zeros((6, 6), dtype=torch.int64)
        cm[1, 1] = 5
        cm[2, 0] = 5
        r = metrics(cm)
        self.assertEqual(r["por_clase"]["muro"]["iou"], 1.0)
        self.assertEqual(r["por_clase"]["puerta"]["recall"], 0.0)
        self.assertIsNone(r["por_clase"]["ventana"]["iou"])
        self.assertEqual(r["iou_medio_presente"], 0.5)

if __name__ == "__main__":
    unittest.main()

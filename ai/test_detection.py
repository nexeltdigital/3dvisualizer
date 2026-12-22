import unittest
from PIL import Image
from ai.main import detect, vanishing_point
import numpy as np


class Detection(unittest.TestCase):
    def test_blank(self):
        self.assertIsNone(vanishing_point(np.zeros((128, 256, 3), dtype="uint8")))

    def test_loft(self):
        with Image.open("assets/loft.png") as image:
            surfaces = detect(image)
        names = {s["name"] for s in surfaces}
        self.assertTrue({"Floor", "Back Wall"}.issubset(names))
        for surface in surfaces:
            self.assertTrue(surface["mask"].startswith("data:image/png;base64,"))
            self.assertGreaterEqual(len(surface["polygon"]), 3)
            self.assertEqual(len(surface["quad"]), 4)

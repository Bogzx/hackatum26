"""Integration checks using the index/module bytes of a real locally built chat HAP."""

import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
import zipfile

HERE = Path(__file__).resolve().parent


class ExtractTests(unittest.TestCase):
    def extract(self, index=None):
        spec = importlib.util.spec_from_file_location("b6_extract", HERE / "extract.py")
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "chat.hap"
            with zipfile.ZipFile(path, "w") as hap:
                hap.writestr("resources.index", index if index is not None else
                             (HERE / "fixtures/chat.resources.index").read_bytes())
                hap.writestr("module.json", (HERE / "fixtures/chat.module.json").read_bytes())
            return module.extract_hap(path)

    def test_real_compiled_hap_retains_declared_bundle_and_source_strings(self):
        result = self.extract()
        self.assertEqual(result["bundle"], "org.blindfold.fixture.chat")
        self.assertEqual(result["module"], "entry")
        # Literals independently checked against fixtures/chat/.../element/string.json.
        self.assertIn("Demo Chat: demo app with synthetic data", result["values"])
        self.assertIn("Demo Chat", result["values"])
        self.assertEqual(len(result["index_sha256"]), 64)

    def test_unsupported_index_is_an_error_instead_of_an_empty_string_table(self):
        with self.assertRaisesRegex(ValueError, "RestoolV2"):
            self.extract(b"unsupported compiled format")

    def test_truncated_index_is_an_error_instead_of_partial_coverage(self):
        index = (HERE / "fixtures/chat.resources.index").read_bytes()
        with self.assertRaises(ValueError):
            self.extract(index[:150])


if __name__ == "__main__":
    unittest.main()

import unittest
from vl_schema_simple import parse
class SemanticPathSeparation(unittest.TestCase):
    def test_optional_path(self):
        x=parse('{"k":"toilet","b":[10,10,90,90],"c":0.8,"e":"visible symbol"}\nEND')
        self.assertTrue(x["strict"]);self.assertEqual(x["records"][0]["p"],[])
    def test_bad_path_never_compiles(self):
        x=parse('{"k":"toilet","b":[10,10,90,90],"c":0.8,"e":"visible symbol","p":[[]],"closed":true}\nEND')
        self.assertFalse(x["strict"]);self.assertEqual(x["pathRejects"],1);self.assertEqual(x["records"][0]["p"],[])
    def test_valid_path(self):
        x=parse('{"k":"wall","b":[10,10,90,90],"c":0.8,"e":"visible ink","p":[[10,10],[90,10],[90,90],[10,90]],"closed":true}\nEND')
        self.assertTrue(x["strict"]);self.assertEqual(len(x["records"][0]["p"]),4)
if __name__=="__main__":unittest.main()

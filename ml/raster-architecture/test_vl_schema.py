import unittest
from vl_schema import parse,validate_record
class Protocol(unittest.TestCase):
    def test_valid_path(self):
        s='{"k":"wall","b":[10,10,100,30],"c":0.9,"e":"ink","p":[[10,10],[100,10],[100,30],[10,30]],"closed":true}\n{"done":true}'
        x=parse(s);self.assertTrue(x["strict"]);self.assertEqual(len(x["records"]),1)
    def test_truncation_no_reconstruction(self):
        x=parse('{"k":"door","b":[1,2,20,40],"c":0.5,"e":"arc","p":[],"closed":false}\n{"k":"wall"')
        self.assertEqual(len(x["records"]),1);self.assertFalse(x["strict"]);self.assertFalse(x["done"]);self.assertEqual(len(x["rejected"]),1)
    def test_no_bbox_derived_path(self):
        x=parse('{"k":"toilet","b":[1,2,20,40],"c":0.7,"e":"symbol","p":[],"closed":false}\n{"done":true}')
        self.assertEqual(x["records"][0]["p"],[])
    def test_invalid_path_and_confidence(self):
        q={"k":"wall","b":[1,2,20,40],"c":1.2,"e":"ink","p":[[1,2],[20,40]],"closed":False}
        self.assertIsNotNone(validate_record(q));q["c"]=1;q["p"]=[[1,2],[55,40]];self.assertIsNotNone(validate_record(q))
if __name__=="__main__":unittest.main()

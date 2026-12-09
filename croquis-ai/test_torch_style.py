import base64
import json
import tempfile
import unittest
from pathlib import Path
import numpy as np
from torch_style import compose, load_passes, MODES

class TestTorchStyle(unittest.TestCase):
    def test_gbuffer(self):
        h,w=64,80
        ids=np.zeros((h,w),dtype="<u2");ids[8:56,10:70]=1
        ids[20:30,20:30]=2
        depth=np.where(ids,5,100).astype("<f4")
        normal=np.zeros((h,w,3),dtype="i1");normal[:,:,2]=127
        free=np.full((h,w),220,dtype="u1")
        light=free.copy();light[34:55,12:69]=70
        cut=np.full((h,w,3),80,dtype="u1")
        b=lambda a:base64.b64encode(a.tobytes()).decode()
        doc=dict(schema="blackline-gbuffer-v1",width=w,height=h,
                 materials=[None,dict(rgb=[170,110,60]),dict(rgb=[80,80,80],cutout=True)],
                 id=b(ids),depth=b(depth),normal=b(normal),light=b(light),lightFree=b(free),cut=b(cut))
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/"passes.json";path.write_text(json.dumps(doc))
            p=load_passes(path)
            for mode in MODES:
                a=compose(p,mode)
                self.assertEqual(a.shape,(h,w,3))
                self.assertTrue(np.array_equal(a,compose(p,mode)))
                self.assertGreater(a[10:15,40:50].mean(),a[40:45,40:50].mean())
            self.assertTrue(np.array_equal(p["ids"],ids))
            self.assertTrue(np.array_equal(p["depth"],depth))
            self.assertGreater(compose(p,"white",shadow=0)[42,45].mean(),compose(p,"white",shadow=1)[42,45].mean())
            self.assertGreater(compose(p,"materials")[12,45,0],compose(p,"materials")[12,45,2])
            self.assertEqual(compose(p,"white")[0,0].tolist(),[255,255,255])
            self.assertLess(compose(p,"white")[25,25].mean(),compose(p,"white")[15,45].mean())

if __name__=="__main__":
    unittest.main()

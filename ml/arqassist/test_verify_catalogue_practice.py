import copy
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import verify_catalogue_practice as V

class IndependentVerifierTests(unittest.TestCase):
    def setUp(self):
        self.id='plan-075'
        self.tag='window-width'
        self.src=json.loads((V.ROOT/V.source_path(self.id)).read_text())
        self.p=copy.deepcopy(self.src)
        i=next(i for i,o in enumerate(self.p['openings']) if o['kind']=='framed-window')
        self.i=i
        o=self.p['openings'][i]
        before=o['width'];o['width']=round(before+.1,6)
        self.p['practice']={'id':self.id+'--practice-'+self.tag,'sourceId':self.id,'sourcePath':V.source_path(self.id),'status':'experimental-not-for-publication','change':{'openingIndex':i,'host':o['host'],'field':'width','before':before,'after':o['width']}}

    def test_valid_and_invalid_native_edit(self):
        self.assertTrue(V.verify(self.p,self.src,self.id,self.tag)['accepted'])
        p=copy.deepcopy(self.p);p['openings'][self.i]['width']=99
        result=V.verify(p,self.src,self.id,self.tag)
        self.assertFalse(result['accepted'])
        self.assertIn('opening-outside-host',result['errors'])
        p=copy.deepcopy(self.p);p['walls'][0]['thickness']*=2
        self.assertIn('unexpected-source-mutation',V.verify(p,self.src,self.id,self.tag)['errors'])

    def test_recovery_changes_strategy_not_geometry_requirements(self):
        p=copy.deepcopy(self.p)
        o=p['openings'][self.i];o['width']=round(self.src['openings'][self.i]['width']+.05,6)
        p['practice']['change']['after']=o['width']
        p['practice']['strategy']='recovery-clearance-first-5cm'
        self.assertTrue(V.verify(p,self.src,self.id,self.tag,5)['accepted'])
        self.assertFalse(V.verify(p,self.src,self.id,self.tag,0)['accepted'])
        p['openings'][self.i]['offset']=-1
        self.assertFalse(V.verify(p,self.src,self.id,self.tag,5)['accepted'])

    def test_all_rejected_runs_recovery_and_fails_closed(self):
        with tempfile.TemporaryDirectory() as t:
            out=Path(t)/'accepted'
            with patch.object(V.subprocess,'run') as gen:
                with self.assertRaises(SystemExit):
                    V.run(out)
                self.assertEqual(gen.call_count,9)
            r=json.loads((out/'verification-report.json').read_text())
            self.assertTrue(r['all_rejected'])
            self.assertTrue(r['adaptive_recovery_used'])
            self.assertTrue(r['requires_generator_review'])
            self.assertEqual(r['accepted'],[])
            self.assertEqual(r['error_frequency']['no-candidate'],144)
            self.assertFalse(r['production_promoted'])
            self.assertEqual([p.name for p in out.iterdir()],['verification-report.json'])

if __name__=='__main__':
    unittest.main()

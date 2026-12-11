import unittest
from agent import dispatch

class RankTests(unittest.TestCase):
    def test_rank(self):
        r = dispatch({"action":"rank","features":[[.1,.1,.1,1],[.9,1,.8,0]]})
        self.assertEqual(r["order"], [1,0])
    def test_learning_and_reset(self):
        a,b=[0.,1.,0.,0.],[1.,0.,0.,0.]
        r=dispatch({"action":"learn","preferred":a,"alternative":b})
        self.assertGreater(r["weights"][1], .45)
        self.assertLess(r["weights"][0], .25)
        self.assertAlmostEqual(sum(r["weights"]),1,places=6)
        # Another request starts at the base weights, not the previous user's state.
        self.assertEqual(dispatch({"action":"learn","preferred":a,"alternative":b}),r)
    def test_reject_text_and_bad_vectors(self):
        for p in [{"action":"rank","features":[[1,1,1,1]],"q":"private"}, {"action":"rank","features":[[1,2,0,0]]},{"action":"rank","features":[[1,float("nan"),0,0]]}]:
            with self.assertRaises(ValueError): dispatch(p)

if __name__ == "__main__": unittest.main()

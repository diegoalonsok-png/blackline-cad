import unittest
from perimeter_solver import polygon,rect_fits,parse_program,solve_perimeter,T

class PerimeterTest(unittest.TestCase):
    def test_notch(self):
        pts,edges,_=polygon([[0,0],[14,0],[14,5],[5,5],[5,14],[0,14]])
        self.assertTrue(rect_fits((0,0,14,5),pts,edges))
        self.assertFalse(rect_fits((2,2,8,8),pts,edges))
    def test_invalid(self):
        with self.assertRaises(ValueError):polygon([[0,0],[4,4],[0,4],[4,0]])
        with self.assertRaises(ValueError):parse_program("ARQPLANTA 2 dormitorios, 1 baño, cocina y living-comedor y garage")
    def test_generation(self):
        shapes=[[[0,0],[15,0],[15,12],[0,12]],
          [[0,0],[22,0],[22,11],[11,11],[11,18],[0,18]],
          [[0,0],[24,0],[24,20],[16,20],[16,12],[8,12],[8,20],[0,20]],
          [[0,0],[22,0],[25,15],[3,15]]]
        for raw in shapes:
            with self.subTest(raw=raw):
                plan=solve_perimeter(raw,"ARQPLANTA 2 dormitorios, 1 baño, cocina y living-comedor")
                pts,edges,_=polygon(raw)
                self.assertEqual(len(plan["rooms"]),6)
                self.assertEqual(len(plan["connections"]),5)
                for r in plan["rooms"]:
                    x,y,w,h=r["clearBounds"]
                    self.assertTrue(rect_fits((x-T,y-T,w+2*T,h+2*T),pts,edges))
                for b in plan["blocks"]:self.assertTrue(rect_fits(b["envelope"],pts,edges))
                for w in plan["walls"]:
                    a,b=w["a"],w["b"]
                    self.assertTrue(rect_fits((min(a[0],b[0])-T/2,min(a[1],b[1])-T/2,abs(a[0]-b[0])+T,abs(a[1]-b[1])+T),pts,edges))
if __name__=="__main__":unittest.main()

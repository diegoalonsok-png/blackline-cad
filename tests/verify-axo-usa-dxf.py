"""Independently reopen the actual browser-downloaded DXF files with ezdxf.
No recovery or rewriting is allowed; reject structural audit repairs."""
import pathlib
import sys
import ezdxf
root=pathlib.Path(sys.argv[1])
for filename in ("plan.dxf","model3d.dxf","fixture.dxf"):
    d=ezdxf.readfile(root/filename)
    assert d.units==6 and d.header["$MEASUREMENT"]==1,(filename,d.units)
    assert d.dxfversion >= "AC1015",d.dxfversion
    audit=d.audit()
    assert not audit.errors and not audit.fixes,(filename,[(e.code,str(e.message)) for e in audit.errors+audit.fixes])
    for name,weight,lt,plot in [
        ("C-PROP-LINE",50,"PHANTOM2",1),("C-PROP-SETB",25,"DASHED2",1),
        ("C-TOPO-MINR",13,"DASHED",1),("A-WALL-EXTR",40,"CONTINUOUS",1),
        ("A-WALL-INTR",30,"CONTINUOUS",1),("A-WALL-PATT",9,"CONTINUOUS",1),
        ("A-WALL-HEAD",15,"HIDDEN2",1),("A-GRID",15,"CENTER2",1),
        ("G-ANNO-VPRT",0,"CONTINUOUS",0),
    ]:
        layer=d.layers.get(name)
        assert (layer.dxf.lineweight,layer.dxf.linetype.upper(),layer.dxf.plot)==(weight,lt,plot),(filename,name,layer.dxf.all_existing_dxf_attribs())
    ms=d.modelspace()
    if filename=="plan.dxf":
        assert "CUSTOM-UNCHANGED" in d.layers
        assert len(ms.query("LINE"))>0
    if filename=="model3d.dxf":
        faces=ms.query("3DFACE")
        assert len(faces)>0 and any(abs(v.z)>0.1 for e in faces for v in [e.dxf.vtx0,e.dxf.vtx1,e.dxf.vtx2,e.dxf.vtx3])
    if filename=="fixture.dxf":
        face=ms.query("3DFACE")[0]; ins=ms.query("INSERT")[0]
        assert [tuple(p) for p in [face.dxf.vtx0,face.dxf.vtx1,face.dxf.vtx2,face.dxf.vtx3]]==[(1,1,2),(4,1,2),(4,3,3),(1,3,3)]
        assert tuple(ins.dxf.insert)==(1,2,3) and abs(ins.dxf.rotation-30)<1e-6 and ins.dxf.layer=="A-DOOR"
        members=list(d.blocks["KEPT"])
        assert len(members)==1 and members[0].dxftype()=="LINE" and members[0].dxf.layer=="CUSTOM"
        assert tuple(members[0].dxf.start)==(0,0,0) and tuple(members[0].dxf.end)==(2,1,0)
    print(filename,"independent ezdxf audit clean, units",d.units,"layers",len(d.layers),"entities",len(ms))

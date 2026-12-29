use acadrust::{CadDocument,DwgWriter,EntityType,Line};
use acadrust::classes::arch::{wall,door,window};
use acadrust::types::Vector3;
use std::path::PathBuf;
fn ordinary(d:&mut CadDocument){d.add_entity(EntityType::Line(Line::from_coords(10000.,5000.,0.,12345.,6789.,0.))).unwrap();}
fn synthetic_wall()->CadDocument{wall(Vector3::new(0.,0.,0.),Vector3::new(8000.,0.,0.),240.,3000.,None).unwrap()}
fn without_graphics(d:&mut CadDocument){let mut count=0;for e in d.entities_mut(){if let EntityType::Extended(e)=e{assert!(e.common.graphic_data.as_ref().is_some_and(|g|!g.is_empty()));e.common.graphic_data=None;count+=1}}assert_eq!(count,1);}
fn main(){let out=PathBuf::from(std::env::args().nth(1).unwrap());std::fs::create_dir_all(&out).unwrap();for (name,mut d) in [("cached-wall",synthetic_wall()),("cached-door",door(900.,2100.,None).unwrap()),("cached-window",window(1200.,1350.,None).unwrap())]{ordinary(&mut d);DwgWriter::write_to_file(out.join(format!("{name}.dwg")),&d).unwrap()}let mut d=synthetic_wall();without_graphics(&mut d);DwgWriter::write_to_file(out.join("all-omitted.dwg"),&d).unwrap();ordinary(&mut d);DwgWriter::write_to_file(out.join("uncached-wall.dwg"),&d).unwrap();}

; Un acceso directo por programa en el menú Inicio, dentro de la carpeta Blackline.
!macro blacklineShortcut NAME ID
  CreateShortCut "$SMPROGRAMS\Blackline\${NAME}.lnk" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "--app=${ID}" "$INSTDIR\resources\icons\${ID}.ico" 0
!macroend
!macro customInstall
  CreateDirectory "$SMPROGRAMS\Blackline"
  !insertmacro blacklineShortcut "CAD2D3D BIM" "cad"
  !insertmacro blacklineShortcut "Blackline Axo" "axo"
  !insertmacro blacklineShortcut "Blackline Mind" "mind"
  !insertmacro blacklineShortcut "Blackline Styles" "styles"
  !insertmacro blacklineShortcut "Blackline Plans" "plans"
  !insertmacro blacklineShortcut "Blackline Blocks" "blocks"
  !insertmacro blacklineShortcut "Blackline Convert" "convert"
  !insertmacro blacklineShortcut "Blackline Photogrammetry" "photo"
  !insertmacro blacklineShortcut "Blackline Search" "search"
  !insertmacro blacklineShortcut "Blackline Hatches" "hatches"
  !insertmacro blacklineShortcut "Blackline Textures" "textures"
  !insertmacro blacklineShortcut "Blackline Games" "games"
!macroend
!macro customUnInstall
  RMDir /r "$SMPROGRAMS\Blackline"
!macroend

; Ofrece la app en «Abrir con» para los .pgn, sin quitarle el sitio al programa que ya los abra.
!macro NSIS_HOOK_POSTINSTALL
  WriteRegStr SHCTX "Software\Classes\MaestroDeAjedrez.pgn" "" "Partidas de ajedrez (PGN)"
  WriteRegStr SHCTX "Software\Classes\MaestroDeAjedrez.pgn\DefaultIcon" "" "$INSTDIR\${MAINBINARYNAME}.exe,0"
  WriteRegStr SHCTX "Software\Classes\MaestroDeAjedrez.pgn\shell\open\command" "" '"$INSTDIR\${MAINBINARYNAME}.exe" "%1"'
  WriteRegStr SHCTX "Software\Classes\.pgn\OpenWithProgids" "MaestroDeAjedrez.pgn" ""
!macroend
!macro NSIS_HOOK_POSTUNINSTALL
  DeleteRegKey SHCTX "Software\Classes\MaestroDeAjedrez.pgn"
  DeleteRegValue SHCTX "Software\Classes\.pgn\OpenWithProgids" "MaestroDeAjedrez.pgn"
!macroend

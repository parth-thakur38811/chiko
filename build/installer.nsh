; Uninstalling removes the "Start with Windows" entry Blip may have added (its registry
; value is named Blip: see src/main/loginItem.js). Not during an update, which runs the
; old uninstaller too: the user's choice should survive it.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Blip"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "Blip"
  ${endIf}
!macroend

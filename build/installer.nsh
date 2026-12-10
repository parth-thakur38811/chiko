; Uninstalling removes the "Start with Windows" entry Chiko may have added (its registry
; value is named Chiko: see src/main/loginItem.js). Not during an update, which runs the
; old uninstaller too: the user's choice should survive it.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Chiko"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "Chiko"
  ${endIf}
!macroend

; Nexus installer customisation (electron-builder NSIS include script).
; Keep this file plain ASCII. It only changes wording and install mode, never what gets installed.

!macro customHeader
  BrandingText "Nexus - Windows Checker"
  !define MUI_WELCOMEPAGE_TITLE "Welcome to Nexus"
  !define MUI_WELCOMEPAGE_TEXT "Nexus is a Windows checker. It scans for junk and leftovers that slow Windows down, and removes them only after you confirm.$\r$\n$\r$\nThis wizard will install Nexus ${VERSION} on your PC.$\r$\n$\r$\nClick Next to continue."
  !define MUI_FINISHPAGE_TITLE "Nexus is ready"
  !define MUI_FINISHPAGE_TEXT "Nexus has been installed on your PC.$\r$\n$\r$\nNexus asks for administrator access when it opens, so it can clean Windows system folders."
!macroend

; Always install just for the current user. This keeps in-app updates silent, and matches existing installs.
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

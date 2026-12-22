[Setup]
AppName=MedStore
AppVersion=1.0
AppPublisher=Medicoventry
DefaultDirName={localappdata}\MedStore
PrivilegesRequired=lowest
OutputDir=.
OutputBaseFilename=MedStore-Setup
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern

[Files]
Source: "dist-win\*"; DestDir: "{app}"; Flags: recursesubdirs createallsubdirs

[Icons]
Name: "{group}\MedStore"; Filename: "{sys}\wscript.exe"; Parameters: "/b ""{app}\launcher.vbs"""; WorkingDir: "{app}"; IconFilename: "{app}\node.exe"
Name: "{commondesktop}\MedStore"; Filename: "{sys}\wscript.exe"; Parameters: "/b ""{app}\launcher.vbs"""; WorkingDir: "{app}"; IconFilename: "{app}\node.exe"

[Run]
Filename: "{sys}\wscript.exe"; Parameters: "/b ""{app}\launcher.vbs"""; Description: "Launch MedStore now"; Flags: postinstall nowait

Dim fso, appDir, shell, http, status

Set fso = CreateObject("Scripting.FileSystemObject")
appDir = fso.GetParentFolderName(WScript.ScriptFullName)
Set shell = CreateObject("WScript.Shell")

' If already running, just open the browser tab
On Error Resume Next
Set http = CreateObject("WinHttp.WinHttpRequest.5.1")
http.SetTimeouts 1500, 1500, 1500, 1500
http.Open "GET", "http://127.0.0.1:5000", False
http.Send
status = http.Status
On Error GoTo 0

If status = 200 Then
    shell.Run "http://localhost:5000"
    WScript.Quit
End If

' Not running — start the server then open browser
shell.CurrentDirectory = appDir
shell.Run Chr(34) & appDir & "\node.exe" & Chr(34) & " " & Chr(34) & appDir & "\backend\server.js" & Chr(34), 0, False
WScript.Sleep 2500
shell.Run "http://localhost:5000"

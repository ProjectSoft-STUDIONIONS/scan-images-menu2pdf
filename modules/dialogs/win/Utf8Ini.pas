unit Utf8Ini;

interface

uses
    System.SysUtils, System.Classes, System.IniFiles;

type
    TUtf8IniFile = class(TMemIniFile)
    public
        constructor Create(const FileName: string);
        procedure ReadFile;
        procedure WriteFile;
    end;

implementation

{ TUtf8IniFile }

constructor TUtf8IniFile.Create(const FileName: string);
begin
    inherited Create(FileName);
    ReadFile;
end;

procedure TUtf8IniFile.ReadFile;
var
    sl: TStringList;
begin
    if FileExists(FileName) then
    begin
        sl := TStringList.Create;
        try
            sl.LoadFromFile(FileName, TEncoding.UTF8);
            SetStrings(sl);
        finally
            sl.Free;
        end;
    end;
end;

procedure TUtf8IniFile.WriteFile;
var
    sl: TStringList;
begin
    sl := TStringList.Create;
    try
        GetStrings(sl);
        sl.SaveToFile(FileName, TEncoding.UTF8);
    finally
        sl.Free;
    end;
end;

end.

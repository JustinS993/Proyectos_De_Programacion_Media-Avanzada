@echo off
setlocal
if not defined MYSQL_BIN set "MYSQL_BIN=C:\Program Files\MySQL\MySQL Server 9.5\bin\mysqld.exe"
set "CFG=%~dp0mysql-custom.ini"

"%MYSQL_BIN%" --defaults-file="%CFG%" --datadir="%~dp0mysql-data" --socket="%~dp0mysql.sock" --log-error="%~dp0mysql-error.log" --console

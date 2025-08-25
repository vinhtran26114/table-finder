# Table Usage Report

- Table: `tbl_inbound_usage_trans`
- Root: `demo`
- Generated: 2025-08-24T23:53:01.300Z

## demo/sub/test.cs

| Line | Tag | Alias | Content |
|---:|:---:|:---:|---|
| 1 |  |  | // using C# string with table name: tbl_inbound_usage_trans |
| 2 | UPDATE |  | string sql = @"update tbl_inbound_usage_trans set col1 = 2 where id = 1"; |

## demo/test.sql

| Line | Tag | Alias | Content |
|---:|:---:|:---:|---|
| 1 |  |  | -- comment referencing tbl_inbound_usage_trans |
| 3 | FROM | ui | FROM tbl_inbound_usage_trans ui |
| 6 | INSERT |  | INSERT INTO tbl_inbound_usage_trans(col1) VALUES (1); |

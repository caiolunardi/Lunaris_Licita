-- Apenas dados artificiais. Nenhum destes sujeitos corresponde a uma conta Access.
INSERT INTO empresas(id,nome) VALUES
 ('h0-a','Homologação A'),('h0-b','Homologação B');
INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado,nome) VALUES
 ('h0-leitor','https://h0.invalid','sintetico-leitor','leitor@h0.invalid','Teste de leitura'),
 ('h0-controle','https://h0.invalid','sintetico-controle','controle@h0.invalid','Controle de isolamento');
INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel) VALUES
 ('h0-leitor','h0-a','CONSULTA'),('h0-controle','h0-b','CONSULTA');

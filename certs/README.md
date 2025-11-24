# Instruções para Certificado SSL

Este arquivo contém instruções sobre como configurar o certificado SSL para a integração com o DefectDojo.

## Sobre o Certificado

O arquivo `fullchain.pem` deve ser colocado nesta pasta (`certs/`) para permitir a comunicação segura com a API do DefectDojo. Este certificado é usado para resolver problemas de verificação SSL que podem ocorrer quando o servidor DefectDojo utiliza certificados autoassinados ou quando há problemas na cadeia de certificação.

## Como Funciona

O sistema foi configurado para:

1. Verificar automaticamente a existência do arquivo `fullchain.pem` nesta pasta
2. Utilizar o certificado como autoridade certificadora (CA) para validar a conexão SSL com o DefectDojo
3. Caso o certificado não seja encontrado, o sistema entrará em modo de compatibilidade (desabilitando a verificação SSL)

## Resolução de Problemas

Se você continuar enfrentando problemas de SSL após adicionar o certificado:

1. Verifique se o arquivo `fullchain.pem` contém a cadeia completa de certificados, incluindo certificados intermediários
2. Certifique-se de que o certificado está no formato PEM correto
3. Reinicie a aplicação após adicionar ou atualizar o certificado

## Segurança

Para ambientes de produção, é altamente recomendado sempre utilizar um certificado válido e manter a verificação SSL ativada. O modo de compatibilidade (com verificação SSL desativada) deve ser usado apenas em ambientes de desenvolvimento.

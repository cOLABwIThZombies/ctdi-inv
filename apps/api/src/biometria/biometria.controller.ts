import { Body, Controller, Delete, Get, Param, Post } from "@nestjs/common";
import type { ConteudoToken } from "@ctdi/shared";
import { UsuarioAtual } from "../auth/decoradores";
import { BiometriaService } from "./biometria.service";

@Controller("biometria")
export class BiometriaController {
  constructor(private readonly biometria: BiometriaService) {}

  @Post("registrar/opcoes")
  opcoesRegistro(@UsuarioAtual() usuario: ConteudoToken) {
    return this.biometria.opcoesRegistro(usuario.sub);
  }

  @Post("registrar/confirmar")
  confirmarRegistro(
    @UsuarioAtual() usuario: ConteudoToken,
    @Body() corpo: { resposta: any; apelido?: string }
  ) {
    return this.biometria.confirmarRegistro(usuario.sub, corpo.resposta, corpo.apelido);
  }

  @Post("autenticar/opcoes")
  opcoesAutenticacao(@UsuarioAtual() usuario: ConteudoToken) {
    return this.biometria.opcoesAutenticacao(usuario.sub);
  }

  @Get("credenciais")
  listar(@UsuarioAtual() usuario: ConteudoToken) {
    return this.biometria.listar(usuario.sub);
  }

  @Delete("credenciais/:id")
  remover(@UsuarioAtual() usuario: ConteudoToken, @Param("id") id: string) {
    return this.biometria.remover(usuario.sub, id);
  }
}
